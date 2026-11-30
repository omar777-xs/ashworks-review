-- Score & rank (see docs/architecture.md):
--   * points from approved tasks by task type × quality, split equally between the assignees;
--   * a late delivery deducts a fixed amount, also split;
--   * attendance: late, absent and absent-with-excuse deduct; leave does not;
--   * everyone takes part and everyone sees everyone's total and rank;
--   * the rank never goes down: it follows the highest total a person ever reached.
-- Every number lives in a table the owner edits. Points count from the day this migration runs.

-- ---------------------------------------------------------------- settings tables

create table public.task_types (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  points numeric(4, 1) not null check (points > 0),
  is_active boolean not null default true,
  sort smallint not null default 0
);
insert into public.task_types (name_ar, name_en, points, sort) values
  ('بوست', 'Post', 1, 1), ('كاروسيل', 'Carousel', 2, 2), ('ريل', 'Reel', 3, 3),
  ('فيديو', 'Video', 5, 4), ('حملة', 'Campaign', 8, 5);

-- One number per rule. `start` is the moment points start counting (epoch seconds).
create table public.score_rules (
  key text primary key,
  value numeric not null
);
insert into public.score_rules (key, value) values
  ('quality_1', 0.90), ('quality_2', 0.75), ('quality_3plus', 0.60),
  ('late_1_2', -1), ('late_3plus', -2),
  ('att_late', -1), ('att_absent', -5), ('att_absent_excused', -3), ('att_leave', 0),
  ('start', extract(epoch from now()));

create table public.rank_levels (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  min_points int not null unique check (min_points >= 0)
);
insert into public.rank_levels (name_ar, name_en, min_points) values
  ('برونز', 'Bronze', 0), ('سيلفر', 'Silver', 70), ('جولد', 'Gold', 200),
  ('بلاتينيوم', 'Platinum', 450), ('دايموند', 'Diamond', 900), ('ليجند', 'Legend', 1500);

alter table public.task_types enable row level security;
alter table public.score_rules enable row level security;
alter table public.rank_levels enable row level security;

create policy task_types_select on public.task_types for select to authenticated
  using ((select private.user_role()) is not null);
create policy task_types_insert on public.task_types for insert to authenticated
  with check ((select private.is_owner()));
create policy task_types_update on public.task_types for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy score_rules_select on public.score_rules for select to authenticated
  using ((select private.user_role()) is not null);
create policy score_rules_update on public.score_rules for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy rank_levels_select on public.rank_levels for select to authenticated
  using ((select private.user_role()) is not null);
create policy rank_levels_insert on public.rank_levels for insert to authenticated
  with check ((select private.is_owner()));
create policy rank_levels_update on public.rank_levels for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy rank_levels_delete on public.rank_levels for delete to authenticated
  using ((select private.is_owner()));

-- ---------------------------------------------------------------- new columns

alter table public.tasks add column task_type_id uuid references public.task_types (id) on delete set null;
create index tasks_task_type_id_idx on public.tasks (task_type_id);

-- Who caused a revision round. Required when changes are requested (old rows are left as they are).
alter table public.task_reviews add column cause text check (cause in ('employee', 'client', 'new_direction'));
alter table public.task_reviews add constraint task_reviews_cause_when_changes
  check ((decision = 'changes_requested') = (cause is not null)) not valid;

alter table public.attendance add column excused boolean not null default false;

-- Only approvers set `excused` (same rules as before, plus that column).
create or replace function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not (select private.has_permission('view_attendance')) then
    new.work_date := (now() at time zone 'Africa/Cairo')::date;
    new.check_in := now();
    new.check_out := null;
    new.status := 'present';
    new.note := null;
    new.excused := false;
  end if;
  return new;
end $$;

create or replace function private.guard_attendance_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.profile_id <> old.profile_id or new.work_date <> old.work_date then
    raise exception 'cannot move an attendance row' using errcode = '42501';
  end if;
  if not (select private.has_permission('view_attendance')) then
    if new.status <> old.status or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by
       or new.check_in is distinct from old.check_in or new.note is distinct from old.note
       or new.excused is distinct from old.excused then
      raise exception 'only approvers can change this' using errcode = '42501';
    end if;
    if new.check_out is distinct from old.check_out then
      if old.check_out is not null or old.approved_at is not null then
        raise exception 'check-out is already set or the day is approved' using errcode = '42501';
      end if;
      new.check_out := now();
    end if;
  end if;
  if new.approved_at is not null and old.approved_at is null then
    new.approved_by := (select auth.uid());
  elsif new.approved_at is null then
    new.approved_by := null;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- ledger

-- Append-only, written only by the triggers below (no write policies).
-- `created_at` is when the points were earned (task completion / day approval), so history stays in order
-- when an event is recalculated.
create table public.score_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  points numeric(6, 2) not null,
  kind text not null check (kind in ('task', 'task_late', 'attendance')),
  task_id uuid references public.tasks (id) on delete cascade,
  attendance_id uuid references public.attendance (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index score_events_profile_created_idx on public.score_events (profile_id, created_at);
create index score_events_task_id_idx on public.score_events (task_id);
create index score_events_attendance_id_idx on public.score_events (attendance_id);
alter table public.score_events enable row level security;

-- Each person sees the reasons behind their own points; owners see everyone's. Totals are public (score_board).
create policy score_events_select on public.score_events for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_owner()));

create function private.score_rule(k text) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.score_rules where key = k), 0)
$$;

-- Recalculates one task's points from its current data.
create function private.score_task(tid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  people int;
  base numeric;
  rounds int;
  quality numeric;
  days_late int;
  late numeric := 0;
begin
  delete from public.score_events where task_id = tid and kind in ('task', 'task_late');

  select id, status, due_date, completed_at, task_type_id into t from public.tasks where id = tid;
  if not found or t.status <> 'done' or t.completed_at is null
     or t.completed_at < to_timestamp(private.score_rule('start')) then
    return;
  end if;
  select count(*) into people from public.task_assignees where task_id = tid;
  if people = 0 then
    return;
  end if;

  select points into base from public.task_types where id = t.task_type_id;
  select count(*) into rounds from public.task_reviews
    where task_id = tid and decision = 'changes_requested' and cause = 'employee';
  quality := case
    when rounds = 0 then 1
    when rounds = 1 then private.score_rule('quality_1')
    when rounds = 2 then private.score_rule('quality_2')
    else private.score_rule('quality_3plus')
  end;
  if base is not null then
    insert into public.score_events (profile_id, points, kind, task_id, created_at)
    select a.profile_id, round(base * quality / people, 2), 'task', tid, t.completed_at
    from public.task_assignees a where a.task_id = tid;
  end if;

  if t.due_date is not null then
    days_late := (t.completed_at at time zone 'Africa/Cairo')::date - t.due_date;
    late := case
      when days_late <= 0 then 0
      when days_late <= 2 then private.score_rule('late_1_2')
      else private.score_rule('late_3plus')
    end;
    if late <> 0 then
      insert into public.score_events (profile_id, points, kind, task_id, created_at)
      select a.profile_id, round(late / people, 2), 'task_late', tid, t.completed_at
      from public.task_assignees a where a.task_id = tid;
    end if;
  end if;
end $$;

-- Recalculates one attendance day's points from its current data.
create function private.score_attendance(aid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a record;
  pts numeric;
begin
  delete from public.score_events where attendance_id = aid;
  select id, profile_id, work_date, status, excused, approved_at into a from public.attendance where id = aid;
  if not found or a.approved_at is null
     or a.work_date < (to_timestamp(private.score_rule('start')) at time zone 'Africa/Cairo')::date then
    return;
  end if;
  pts := case a.status
    when 'late' then private.score_rule('att_late')
    when 'absent' then case when a.excused then private.score_rule('att_absent_excused')
                            else private.score_rule('att_absent') end
    when 'leave' then private.score_rule('att_leave')
    else 0
  end;
  if pts <> 0 then
    insert into public.score_events (profile_id, points, kind, attendance_id, created_at)
    values (a.profile_id, pts, 'attendance', aid, a.approved_at);
  end if;
end $$;

create function private.score_on_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'done' or old.status = 'done' then
    perform private.score_task(new.id);
  end if;
  return new;
end $$;
create trigger tasks_score after update of status, due_date, task_type_id, completed_at on public.tasks
  for each row execute function private.score_on_task();

create function private.score_on_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid := coalesce(new.task_id, old.task_id);
begin
  -- Skip when the whole task is being deleted (its events go with it).
  if exists (select 1 from public.tasks where id = tid and status = 'done') then
    perform private.score_task(tid);
  end if;
  return null;
end $$;
create trigger task_assignees_score after insert or delete on public.task_assignees
  for each row execute function private.score_on_assignee();

create function private.score_on_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.tasks where id = new.task_id and status = 'done') then
    perform private.score_task(new.task_id);
  end if;
  return new;
end $$;
create trigger task_reviews_score after insert or update of cause, decision on public.task_reviews
  for each row execute function private.score_on_review();

create function private.score_on_attendance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.score_attendance(new.id);
  return new;
end $$;
create trigger attendance_score after insert or update of status, excused, approved_at on public.attendance
  for each row execute function private.score_on_attendance();

revoke execute on function private.score_rule(text), private.score_task(uuid), private.score_attendance(uuid),
  private.score_on_task(), private.score_on_assignee(), private.score_on_review(), private.score_on_attendance()
  from public, anon, authenticated;

-- ---------------------------------------------------------------- read functions (totals are public)

-- Every active person with their total, the highest total they reached, and the rank that highest total earns.
create function public.score_board()
returns table (
  profile_id uuid, full_name text, role public.app_role, total numeric, peak numeric,
  rank_ar text, rank_en text, rank_min int, next_ar text, next_en text, next_min int)
language sql stable security definer set search_path = '' as $$
  with running as (
    select e.profile_id, sum(e.points) over (partition by e.profile_id order by e.created_at, e.id) as run
    from public.score_events e
  ),
  agg as (
    select p.id, p.full_name, p.role,
      greatest(coalesce((select sum(e.points) from public.score_events e where e.profile_id = p.id), 0), 0) as total,
      greatest(coalesce((select max(r.run) from running r where r.profile_id = p.id), 0), 0) as peak
    from public.profiles p
    where p.is_active and (select private.user_role()) is not null
  )
  select a.id, a.full_name, a.role, a.total, a.peak,
    cur.name_ar, cur.name_en, cur.min_points, nxt.name_ar, nxt.name_en, nxt.min_points
  from agg a
  left join lateral (select l.name_ar, l.name_en, l.min_points from public.rank_levels l
                     where l.min_points <= a.peak order by l.min_points desc limit 1) cur on true
  left join lateral (select l.name_ar, l.name_en, l.min_points from public.rank_levels l
                     where l.min_points > a.peak order by l.min_points limit 1) nxt on true
  order by a.total desc, a.full_name
$$;

-- Points earned per month (Cairo) by one person, last 12 months.
create function public.score_by_month(p_profile uuid)
returns table (month text, points numeric)
language sql stable security definer set search_path = '' as $$
  select to_char(e.created_at at time zone 'Africa/Cairo', 'YYYY-MM'), sum(e.points)
  from public.score_events e
  where e.profile_id = p_profile
    and (select private.user_role()) is not null
    and e.created_at >= date_trunc('month', now() at time zone 'Africa/Cairo') - interval '11 months'
  group by 1
  order by 1
$$;

revoke execute on function public.score_board(), public.score_by_month(uuid) from public, anon;
grant execute on function public.score_board(), public.score_by_month(uuid) to authenticated;
