-- Team numbers for the employee dashboard, admins renaming people, and announcement notifications.
-- emp1 and emp2 are on Test Team: Task One (emp1, in review) and Task Two (emp2, todo) are open;
-- Secret Task (emp2) is on a sensitive project and must not count.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select tests.login('emp1@test.local');
select results_eq(
  $$select team_name, open from public.team_numbers()$$,
  $$values ('Test Team'::text, 2)$$,
  'an employee sees their team''s open tasks, without the sensitive one');
reset role;

select tests.login('owner@test.local');
select is_empty($$select team_id from public.team_numbers()$$,
  'someone in no team gets no numbers');
reset role;

select tests.login('admin@test.local');
select lives_ok(
  $$update public.profiles set full_name = 'Employee Renamed'
    where id = 'a0000000-0000-4000-8000-000000000004'$$,
  'an admin with manage_users renames an employee');
select throws_ok(
  $$update public.profiles set full_name = 'Owner Renamed'
    where id = 'a0000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'an admin cannot rename an owner');
reset role;

select tests.login('owner@test.local');
insert into public.announcements (id, title)
values ('e0000000-0000-4000-8000-000000000001', 'Test announcement');
reset role;
select ok(
  exists (select 1 from public.notifications
          where link = '/announcements#e0000000-0000-4000-8000-000000000001'),
  'posting notifies people with a link to the announcement');

select tests.login('owner@test.local');
delete from public.announcements where id = 'e0000000-0000-4000-8000-000000000001';
reset role;
select ok(
  not exists (select 1 from public.notifications
              where link = '/announcements#e0000000-0000-4000-8000-000000000001'),
  'deleting the announcement deletes its notifications');

select * from finish();
rollback;
