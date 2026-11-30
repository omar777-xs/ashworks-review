-- Recurring tasks: a manager marks a task weekly or monthly. On its date a job
-- makes the next copy: same project, title, description, priority, type, Drive link and
-- assignees, status To do, due date moved by one period. The repeat moves to the new copy, so a
-- series always has one task that carries it; clearing it on that task stops the series.

create type public.task_repeat as enum ('weekly', 'monthly');

alter table public.tasks
  add column repeat public.task_repeat,
  add column repeat_on date;
create index tasks_repeat_on_idx on public.tasks (repeat_on) where repeat is not null;

create function private.repeat_step(r public.task_repeat) returns interval
language sql immutable set search_path = '' as $$
  select case r when 'weekly' then interval '7 days' else interval '1 month' end
$$;

-- repeat_on is the Cairo date of the next copy: one period after the repeat was set.
-- security definer: it runs for whoever saves the task, and the private helpers are not theirs to call.
create function private.task_repeat_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.repeat is null then
    new.repeat_on := null;
  elsif tg_op = 'INSERT' then
    -- copies made by the job arrive with their own date
    new.repeat_on := coalesce(new.repeat_on,
      ((now() at time zone 'Africa/Cairo')::date + private.repeat_step(new.repeat))::date);
  elsif new.repeat is distinct from old.repeat then
    new.repeat_on := ((now() at time zone 'Africa/Cairo')::date + private.repeat_step(new.repeat))::date;
  else
    new.repeat_on := old.repeat_on;
  end if;
  return new;
end $$;
create trigger tasks_repeat_schedule before insert or update of repeat, repeat_on on public.tasks
  for each row execute function private.task_repeat_schedule();

-- Only managers set or stop a repeat (same list as before, plus the two new columns).
create or replace function private.guard_task_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.status = 'done' and old.status is distinct from 'done'
       and not private.has_permission('approve_tasks') then
      raise exception 'only approvers can mark a task done' using errcode = '42501';
    end if;
    if old.status = 'done' and new.status <> 'done'
       and not private.has_permission('approve_tasks') then
      raise exception 'only approvers can reopen a done task' using errcode = '42501';
    end if;
    if new.status = 'changes_requested' and old.status is distinct from 'changes_requested'
       and not private.has_permission('manage_tasks') then
      raise exception 'only reviewers can request changes' using errcode = '42501';
    end if;
    if not private.has_permission('manage_tasks') and (
      new.project_id, new.title, new.description, new.priority, new.due_date,
      new.review_round, new.review_phase, new.created_by, new.task_type_id,
      new.repeat, new.repeat_on
    ) is distinct from (
      old.project_id, old.title, old.description, old.priority, old.due_date,
      old.review_round, old.review_phase, old.created_by, old.task_type_id,
      old.repeat, old.repeat_on
    ) then
      raise exception 'you can only change status, position and drive link' using errcode = '42501';
    end if;
  end if;
  -- completed_at is set only by this trigger: when a task becomes Done, cleared when it leaves Done.
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := now();
  elsif new.status = 'done' then
    new.completed_at := old.completed_at;
  else
    new.completed_at := null;
  end if;
  return new;
end $$;

-- The daily job. A missed run catches up with one copy, dated for the next period still ahead.
create function private.repeat_tasks() returns void
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  t public.tasks;
  copy_id uuid;
  next_on date;
begin
  for t in
    select * from public.tasks
    where repeat is not null and repeat_on <= today
    for update skip locked
  loop
    next_on := (t.repeat_on + private.repeat_step(t.repeat))::date;
    while next_on <= today loop
      next_on := (next_on + private.repeat_step(t.repeat))::date;
    end loop;

    insert into public.tasks (project_id, title, description, priority, task_type_id, drive_url,
                              due_date, status, created_by, repeat, repeat_on)
    values (t.project_id, t.title, t.description, t.priority, t.task_type_id, t.drive_url,
            (t.due_date + private.repeat_step(t.repeat))::date, 'todo', t.created_by,
            t.repeat, next_on)
    returning id into copy_id;

    insert into public.task_assignees (task_id, profile_id)
    select copy_id, a.profile_id
    from public.task_assignees a
    join public.profiles p on p.id = a.profile_id and p.is_active
    where a.task_id = t.id;

    update public.tasks set repeat = null where id = t.id;
  end loop;
end $$;
revoke execute on function private.repeat_tasks(), private.task_repeat_schedule(),
  private.repeat_step(public.task_repeat) from public, anon, authenticated;

-- 03:00 UTC is 05:00 or 06:00 in Cairo: the copies are on the board when the day starts.
select cron.schedule('repeat-tasks', '0 3 * * *', 'select private.repeat_tasks()');
