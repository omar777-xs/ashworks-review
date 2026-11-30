-- Check-out after the day is approved, still once and with server time
-- (migration checkout_after_approval). emp1 has an unapproved day yesterday in the seed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select tests.login('admin@test.local');
update public.attendance set approved_at = now()
where profile_id = 'a0000000-0000-4000-8000-000000000004' and work_date = current_date - 1;

reset role;
select tests.login('emp1@test.local');
select lives_ok(
  $$ update public.attendance set check_out = '2000-01-01T00:00:00Z'
     where profile_id = 'a0000000-0000-4000-8000-000000000004' and work_date = current_date - 1 $$,
  'an employee checks out after the day was approved');
select ok(
  (select check_out > now() - interval '1 minute' from public.attendance
   where profile_id = 'a0000000-0000-4000-8000-000000000004' and work_date = current_date - 1),
  'the check-out time is the server time, not the one sent');
select throws_ok(
  $$ update public.attendance set check_out = '2000-01-02T00:00:00Z'
     where profile_id = 'a0000000-0000-4000-8000-000000000004' and work_date = current_date - 1 $$,
  '42501', null, 'check-out is set only once');

select * from finish();
rollback;
