-- Employee requests on the Requests page: leave, raise, tools, complaint.
--   * any active person files them for themselves and sees only their own;
--   * owners and admins with manage_requests see them all, set the status and reply;
--   * a complaint is anonymous: its author is kept apart (private.complaint_authors) and
--     requests.created_by stays empty, so nobody, owners included, can see who filed it;
--   * an accepted leave is written to attendance as approved "leave" days;
--   * a new request notifies the people who answer; a status change or reply notifies the requester.
-- New enum values are compared as text below: they cannot be used as enum literals in the
-- transaction that adds them.

alter type public.request_kind add value if not exists 'leave';
alter type public.request_kind add value if not exists 'raise';
alter type public.request_kind add value if not exists 'tools';
alter type public.request_kind add value if not exists 'complaint';

alter table public.requests alter column created_by drop not null;
alter table public.requests
  add column reply text check (char_length(reply) <= 2000),
  add column starts_on date,
  add column ends_on date;
alter table public.requests add constraint requests_leave_dates check (
  kind::text <> 'leave'
  or (starts_on is not null and ends_on is not null and ends_on >= starts_on and ends_on - starts_on <= 30)
);

create function private.is_staff_request(k public.request_kind) returns boolean
language sql immutable set search_path = '' as $$
  select k::text in ('leave', 'raise', 'tools', 'complaint')
$$;

-- Who filed each complaint. Not reachable through the API; only the functions below read it.
create table private.complaint_authors (
  request_id uuid primary key references public.requests (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade
);
create index complaint_authors_profile_id_idx on private.complaint_authors (profile_id);
alter table private.complaint_authors enable row level security; -- no policies

create function private.is_complaint_author(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.complaint_authors c
                 where c.request_id = rid and c.profile_id = (select auth.uid()))
$$;

-- ---------------------------------------------------------------- policies

drop policy requests_select on public.requests;
create policy requests_select on public.requests for select to authenticated
  using (created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
    or (select private.has_permission('manage_requests'))
    or (created_by is null and (select private.is_complaint_author(id))));

drop policy requests_insert on public.requests;
create policy requests_insert on public.requests for insert to authenticated
  with check (
    -- client requests and team issues: as before
    (not private.is_staff_request(kind) and created_by = (select auth.uid())
      and (select private.has_permission('manage_requests')))
    -- employee requests: any active person, for themselves (a complaint arrives without a name)
    or (private.is_staff_request(kind) and (select private.user_role()) is not null
      and (created_by = (select auth.uid()) or (kind::text = 'complaint' and created_by is null))));

drop policy requests_update on public.requests;
create policy requests_update on public.requests for update to authenticated
  using ((select private.has_permission('manage_requests'))
    or (created_by = (select auth.uid()) and not private.is_staff_request(kind)))
  with check ((select private.has_permission('manage_requests'))
    or (created_by = (select auth.uid()) and not private.is_staff_request(kind)));

-- ---------------------------------------------------------------- triggers

-- Before insert: a complaint loses its author; an employee request starts as new with no reply.
create function private.prepare_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_staff_request(new.kind) then
    new.status := 'open';
    new.reply := null;
    new.assigned_to := null;
    new.task_id := null;
    if new.kind::text = 'complaint' then
      new.created_by := null;
    end if;
    if new.kind::text <> 'leave' then
      new.starts_on := null;
      new.ends_on := null;
    end if;
  end if;
  return new;
end $$;
create trigger requests_prepare before insert on public.requests
  for each row execute function private.prepare_request();

-- After insert: keep the complaint's author apart, and tell the people who answer.
create function private.after_request_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff_request(new.kind) then
    return new;
  end if;
  if new.kind::text = 'complaint' then
    insert into private.complaint_authors (request_id, profile_id) values (new.id, auth.uid());
  end if;
  insert into public.notifications (profile_id, type, title, body, link)
  select p.id, 'staff_request', 'staff_request', new.title, '/requests/' || new.id
  from public.profiles p
  where p.is_active and p.id is distinct from (select auth.uid())
    and (p.role = 'owner' or (p.role = 'admin' and exists (
      select 1 from public.admin_permissions ap where ap.profile_id = p.id and ap.permission = 'manage_requests')));
  return new;
end $$;
create trigger requests_after_insert after insert on public.requests
  for each row execute function private.after_request_insert();

-- After a status change or reply: tell the requester; an accepted leave goes into attendance.
create function private.after_request_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  requester uuid;
begin
  if not private.is_staff_request(new.kind)
     or (new.status = old.status and new.reply is not distinct from old.reply) then
    return new;
  end if;
  requester := coalesce(new.created_by,
    (select c.profile_id from private.complaint_authors c where c.request_id = new.id));

  if requester is not null and requester is distinct from (select auth.uid()) then
    insert into public.notifications (profile_id, type, title, body, link)
    values (requester, 'request_update', 'request_update', new.title, '/requests/' || new.id);
  end if;

  if new.kind::text = 'leave' and new.status = 'resolved' and old.status <> 'resolved' and requester is not null then
    -- The attendance guards let this through (the person answering may not be an attendance approver).
    perform set_config('app.leave_sync', 'on', true);
    insert into public.attendance (profile_id, work_date, status, approved_at, approved_by)
    select requester, d::date, 'leave', now(), auth.uid()
    from generate_series(new.starts_on, new.ends_on, interval '1 day') d
    on conflict (profile_id, work_date) do update
      set status = 'leave', excused = false, approved_at = coalesce(public.attendance.approved_at, now());
    perform set_config('app.leave_sync', 'off', true);
  end if;
  return new;
end $$;
create trigger requests_after_update after update of status, reply on public.requests
  for each row execute function private.after_request_update();

-- Attendance guards: same rules as before, skipped only while an accepted leave is being written.
create or replace function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('app.leave_sync', true) = 'on' then
    return new;
  end if;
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
  if current_setting('app.leave_sync', true) is distinct from 'on'
     and not (select private.has_permission('view_attendance')) then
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

revoke execute on function private.prepare_request(), private.after_request_insert(), private.after_request_update()
  from public, anon, authenticated;
revoke execute on function private.is_complaint_author(uuid), private.is_staff_request(public.request_kind) from public, anon;
grant execute on function private.is_complaint_author(uuid), private.is_staff_request(public.request_kind) to authenticated;
