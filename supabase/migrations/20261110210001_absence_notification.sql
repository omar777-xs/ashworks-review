-- Absence notification: also when a day is changed to absent (approve / record), and never to the owner who did it.
create or replace function private.notify_absence() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'absent' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'absent' then return new; end if;
  end if;
  insert into public.notifications (profile_id, type, title, body, link)
  select p.id, 'absence', 'absence',
         (select full_name from public.profiles where id = new.profile_id) || ' · ' || new.work_date::text,
         '/attendance'
  from public.profiles p
  where p.role = 'owner' and p.is_active and p.id is distinct from (select auth.uid());
  return new;
end $$;

drop trigger attendance_notify_absence on public.attendance;
create trigger attendance_notify_absence after insert or update of status on public.attendance
  for each row execute function private.notify_absence();
