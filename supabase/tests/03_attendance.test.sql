-- Attendance guards. emp1 has an unapproved day yesterday (seed).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select tests.login('emp2@test.local');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000005', '2020-01-01', '2020-01-01 08:00+00', 'present')$$,
  'an employee checks in');
reset role;
select ok(
  (select work_date = (now() at time zone 'Africa/Cairo')::date and check_in > now() - interval '1 minute'
   from public.attendance where profile_id = 'a0000000-0000-4000-8000-000000000005'),
  'a self check-in always gets today (Cairo) and the server time');

select tests.login('emp1@test.local');
select throws_ok(
  $$update public.attendance set approved_at = now()
    where profile_id = 'a0000000-0000-4000-8000-000000000004'$$,
  '42501', null, 'an employee cannot approve their own day');

reset role;
select tests.login('admin@test.local');
select lives_ok(
  $$update public.attendance set approved_at = now(), status = 'late'
    where profile_id = 'a0000000-0000-4000-8000-000000000004'$$,
  'an admin with view_attendance approves the day');

select * from finish();
rollback;
