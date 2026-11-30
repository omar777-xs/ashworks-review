-- Everyone's own check-in counts only from the office network, owners and approvers included
--. Approvers still record days for other people from anywhere.
-- Otherwise as in migration office_network.
create or replace function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('app.leave_sync', true) = 'on' then
    return new;
  end if;
  if new.profile_id = (select auth.uid()) and not private.from_office() then
    raise exception 'not_office' using errcode = '42501';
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
