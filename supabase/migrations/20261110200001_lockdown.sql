-- Lockdown after the code review of 2026-11-10.

-- 1. Attendance: a non-approver can only check in for today (Cairo) at the current time...
create function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not (select private.has_permission('view_attendance')) then
    new.work_date := (now() at time zone 'Africa/Cairo')::date;
    new.check_in := now();
    new.check_out := null;
    new.status := 'present';
    new.note := null;
  end if;
  return new;
end $$;
create trigger attendance_guard_insert before insert on public.attendance
  for each row execute function private.guard_attendance_insert();

-- ...and can only set a missing check-out, once, to the current time, before the day is approved.
create or replace function private.guard_attendance_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.profile_id <> old.profile_id or new.work_date <> old.work_date then
    raise exception 'cannot move an attendance row' using errcode = '42501';
  end if;
  if not (select private.has_permission('view_attendance')) then
    if new.status <> old.status or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by
       or new.check_in is distinct from old.check_in or new.note is distinct from old.note then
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

-- 2. Profiles: only an owner can change another owner's row (an admin with manage_users cannot deactivate or rename an owner).
create or replace function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if old.role = 'owner' and old.id <> auth.uid() and not private.is_owner() then
    raise exception 'only owners can change an owner' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and not private.is_owner() then
    raise exception 'only owners can change roles' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active and not private.has_permission('manage_users') then
    raise exception 'not allowed to change active state' using errcode = '42501';
  end if;
  if new.email is distinct from old.email and not private.has_permission('manage_users') then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;

-- 3. Notifications are written by triggers only (security definer); nobody inserts them through the API.
drop policy notifications_insert on public.notifications;

-- 4. An approver without manage_tasks can also write the review record for their approval.
drop policy task_reviews_insert on public.task_reviews;
create policy task_reviews_insert on public.task_reviews for insert to authenticated
  with check ((select private.has_permission('manage_tasks')) or (select private.has_permission('approve_tasks')));

revoke execute on function private.guard_attendance_insert() from public, anon, authenticated;
