-- Office network, final rule: everyone's own check-in AND check-out count only
-- from the office network, owners and admins included. "Record a day" (an approver's approved
-- row, for anyone, themselves too) and approvals work from anywhere. Check-out is now sent from
-- the browser, like check-in, so the database sees the person's own address.

-- Insert: a self check-in needs the office; an approver's recorded (approved) day does not.
create or replace function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('app.leave_sync', true) = 'on' then
    return new;
  end if;
  if new.profile_id = (select auth.uid())
     and not (new.approved_at is not null and (select private.has_permission('view_attendance')))
     and not private.from_office() then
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

-- Update: setting one's own check-out needs the office. Otherwise as in migration
-- checkout_after_approval.
create or replace function private.guard_attendance_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.profile_id <> old.profile_id or new.work_date <> old.work_date then
    raise exception 'cannot move an attendance row' using errcode = '42501';
  end if;
  if current_setting('app.leave_sync', true) is distinct from 'on'
     and new.profile_id = (select auth.uid())
     and new.check_out is distinct from old.check_out
     and not private.from_office() then
    raise exception 'not_office' using errcode = '42501';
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
