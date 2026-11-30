-- Check-out reminders at 18:00 and 19:00 Cairo (migrations checkout_reminder, checkout_reminder_7pm).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

-- emp1 checked in on 2026-12-01 and did not check out; emp2 checked in and out.
select set_config('app.leave_sync', 'on', true);
insert into public.attendance (profile_id, work_date, check_in, status)
values ('a0000000-0000-4000-8000-000000000004', '2026-12-01', '2026-12-01 07:00+00', 'present');
insert into public.attendance (profile_id, work_date, check_in, check_out, status)
values ('a0000000-0000-4000-8000-000000000005', '2026-12-01', '2026-12-01 07:00+00',
        '2026-12-01 15:00+00', 'present');
select set_config('app.leave_sync', 'off', true);

-- New reminders carry the transaction's time (now()); date them to the run, like a real evening.
create function pg_temp.run(p_when timestamptz) returns int language sql as $$
  select private.notify_missing_checkout(p_when);
  update public.notifications set created_at = p_when
  where type = 'checkout_reminder' and created_at = now();
  select count(*)::int from public.notifications
  where type = 'checkout_reminder' and profile_id = 'a0000000-0000-4000-8000-000000000004';
$$;

select is(pg_temp.run('2026-12-01 15:00+00'), 0, 'no reminder before 18:00 Cairo');
select is(pg_temp.run('2026-12-01 16:00+00'), 1, 'the first reminder from 18:00 Cairo');
select is(pg_temp.run('2026-12-01 16:30+00'), 1, 'only one before 19:00');
select is(pg_temp.run('2026-12-01 17:00+00'), 2, 'a second reminder from 19:00 Cairo');
select is(pg_temp.run('2026-12-01 20:00+00'), 2, 'never more than two a day');

select * from finish();
rollback;
