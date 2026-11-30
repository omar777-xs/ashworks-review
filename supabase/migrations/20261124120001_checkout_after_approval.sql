-- A person may check out even after an approver has approved the day:
-- approvers often approve during the day, which used to take the check-out button away.
-- Check-out is still set once, with server time. Otherwise as in migration employee_requests.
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
      if old.check_out is not null or old.check_in is null then
        raise exception 'check-out is already set or there is no check-in' using errcode = '42501';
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
