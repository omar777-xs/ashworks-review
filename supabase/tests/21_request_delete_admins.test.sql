-- Deleting a request: owners and admins with manage_requests (migration request_delete_admins).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select tests.login('admin@test.local');
insert into public.requests (id, kind, title, created_by)
values ('e0000000-0000-4000-8000-000000000021', 'issue', 'Issue',
        'a0000000-0000-4000-8000-000000000002');

-- An admin without manage_requests deletes nothing.
reset role;
select tests.login('limited@test.local');
delete from public.requests where id = 'e0000000-0000-4000-8000-000000000021';
reset role;
select tests.login('admin@test.local');
select results_eq(
  $$ select count(*) from public.requests where id = 'e0000000-0000-4000-8000-000000000021' $$,
  array[1::bigint], 'an admin without manage_requests cannot delete a request');

-- Neither does an employee.
reset role;
select tests.login('emp1@test.local');
delete from public.requests where id = 'e0000000-0000-4000-8000-000000000021';
reset role;
select tests.login('admin@test.local');
select results_eq(
  $$ select count(*) from public.requests where id = 'e0000000-0000-4000-8000-000000000021' $$,
  array[1::bigint], 'an employee cannot delete a request');

-- An admin with manage_requests can.
delete from public.requests where id = 'e0000000-0000-4000-8000-000000000021';
select results_eq(
  $$ select count(*) from public.requests where id = 'e0000000-0000-4000-8000-000000000021' $$,
  array[0::bigint], 'an admin with manage_requests deletes a request');

-- Employee requests too: emp1's leave request, deleted by the admin.
reset role;
select tests.login('emp1@test.local');
insert into public.requests (id, kind, title, created_by, starts_on, ends_on)
values ('e0000000-0000-4000-8000-000000000022', 'leave', 'Leave',
        'a0000000-0000-4000-8000-000000000004', current_date + 10, current_date + 12);
reset role;
select tests.login('admin@test.local');
update public.requests set status = 'resolved' where id = 'e0000000-0000-4000-8000-000000000022';
select results_eq(
  $$ select count(*) from public.attendance
     where profile_id = 'a0000000-0000-4000-8000-000000000004'
       and work_date between current_date + 10 and current_date + 12 and status = 'leave' $$,
  array[3::bigint], 'an accepted leave writes its 3 days to attendance');
delete from public.requests where id = 'e0000000-0000-4000-8000-000000000022';
select results_eq(
  $$ select count(*) from public.requests where id = 'e0000000-0000-4000-8000-000000000022' $$,
  array[0::bigint], 'an admin with manage_requests deletes an employee request');
select results_eq(
  $$ select count(*) from public.attendance
     where profile_id = 'a0000000-0000-4000-8000-000000000004'
       and work_date between current_date + 10 and current_date + 12 $$,
  array[0::bigint], 'deleting an accepted leave removes its days from attendance');

select * from finish();
rollback;
