-- A person who was assigned to tasks can be deleted (migration delete_person_history), and
-- removing someone from a task is still logged. emp1 is assigned to Task One (seed).
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select tests.login('owner@test.local');
delete from public.task_assignees
where task_id = 'd0000000-0000-4000-8000-000000000001'
  and profile_id = 'a0000000-0000-4000-8000-000000000004';

reset role;
select is(
  (select count(*) from public.task_events
   where task_id = 'd0000000-0000-4000-8000-000000000001' and kind = 'assignee_removed'
     and profile_id = 'a0000000-0000-4000-8000-000000000004')::int,
  1, 'removing someone from a task is logged');

insert into public.task_assignees (task_id, profile_id)
values ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004');

select lives_ok(
  $$ delete from auth.users where id = 'a0000000-0000-4000-8000-000000000004' $$,
  'a person assigned to a task can be deleted');
select is(
  (select count(*) from public.profiles where id = 'a0000000-0000-4000-8000-000000000004')::int,
  0, 'their profile went with the account');

select * from finish();
rollback;
