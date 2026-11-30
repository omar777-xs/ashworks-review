-- Employee requests: own requests only, anonymous complaints, accepted leave goes to attendance.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select tests.login('emp1@test.local');
select lives_ok(
  $$insert into public.requests (id, kind, title, created_by, starts_on, ends_on)
    values ('e0000000-0000-4000-8000-000000000001', 'leave', 'Leave',
            'a0000000-0000-4000-8000-000000000004', current_date + 10, current_date + 12)$$,
  'an employee files a leave request');
select lives_ok(
  $$insert into public.requests (id, kind, title, created_by)
    values ('e0000000-0000-4000-8000-000000000002', 'complaint', 'Complaint', null)$$,
  'an employee files a complaint');
select results_eq('select count(*) from public.requests', array[2::bigint],
  'the employee sees both of their requests');
select throws_ok('select * from private.complaint_authors', '42501', null,
  'nobody reads who wrote a complaint');

-- The employee tries to accept their own leave: the row is not theirs to change.
update public.requests set status = 'resolved' where id = 'e0000000-0000-4000-8000-000000000001';

reset role;
select tests.login('emp2@test.local');
select results_eq('select count(*) from public.requests', array[0::bigint],
  'another employee sees none of them');

reset role;
select ok(
  (select status = 'open' and created_by is not null from public.requests
   where id = 'e0000000-0000-4000-8000-000000000001')
  and (select created_by is null from public.requests where id = 'e0000000-0000-4000-8000-000000000002'),
  'the employee could not accept their own leave, and the complaint has no author');

select tests.login('owner@test.local');
select lives_ok(
  $$update public.requests set status = 'resolved', reply = 'OK'
    where id = 'e0000000-0000-4000-8000-000000000001'$$,
  'an owner accepts the leave');
reset role;
select results_eq(
  $$select count(*) from public.attendance
    where profile_id = 'a0000000-0000-4000-8000-000000000004' and status = 'leave'
      and approved_at is not null and work_date between current_date + 10 and current_date + 12$$,
  array[3::bigint], 'an accepted 3-day leave writes 3 approved leave days');

select * from finish();
rollback;
