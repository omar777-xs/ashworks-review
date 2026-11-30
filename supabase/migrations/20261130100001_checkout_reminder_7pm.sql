-- A second check-out reminder at 19:00 Cairo: people were reminded at 18:00
-- and still left without checking out (most leave around 19:00). Now up to two reminders a day:
-- from 18:00 the first, from 19:00 the second. Otherwise as in migration checkout_reminder.
create or replace function private.notify_missing_checkout(p_at timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cairo timestamp := p_at at time zone 'Africa/Cairo';
  h int := extract(hour from cairo);
begin
  if h < 18 then
    return;
  end if;

  insert into public.notifications (profile_id, type, title, body, link)
  select a.profile_id, 'checkout_reminder', 'checkout_reminder', null, '/attendance'
  from public.attendance a
  join public.profiles p on p.id = a.profile_id and p.is_active
  where a.work_date = cairo::date
    and a.check_in is not null
    and a.check_out is null
    and (
      select count(*) from public.notifications n
      where n.profile_id = a.profile_id
        and n.type = 'checkout_reminder'
        and (n.created_at at time zone 'Africa/Cairo')::date = cairo::date
    ) < case when h >= 19 then 2 else 1 end;
end $$;
revoke execute on function private.notify_missing_checkout(timestamptz) from public, anon, authenticated;
