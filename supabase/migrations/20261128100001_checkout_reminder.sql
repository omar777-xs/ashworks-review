-- Check-out reminder: many days had a check-in and no check-out. From 18:00
-- Cairo, anyone who checked in today and has not checked out gets one notification (bell and
-- phone), once a day. Like notify_overdue_tasks, the job runs every hour so it follows Cairo's clock
-- through daylight saving. p_at lets the tests pick the time.

create function private.notify_missing_checkout(p_at timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cairo timestamp := p_at at time zone 'Africa/Cairo';
begin
  if extract(hour from cairo) < 18 then
    return;
  end if;

  insert into public.notifications (profile_id, type, title, body, link)
  select a.profile_id, 'checkout_reminder', 'checkout_reminder', null, '/attendance'
  from public.attendance a
  join public.profiles p on p.id = a.profile_id and p.is_active
  where a.work_date = cairo::date
    and a.check_in is not null
    and a.check_out is null
    and not exists (
      select 1 from public.notifications n
      where n.profile_id = a.profile_id
        and n.type = 'checkout_reminder'
        and (n.created_at at time zone 'Africa/Cairo')::date = cairo::date
    );
end $$;
revoke execute on function private.notify_missing_checkout(timestamptz) from public, anon, authenticated;

select cron.schedule('remind-checkout', '0 * * * *', 'select private.notify_missing_checkout()');
