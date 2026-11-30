-- Board order: one shared order per column (tasks.position, lowest first).
-- emp2 is on Task Two (todo); Task One is in review.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select tests.login('emp2@test.local');
select lives_ok(
  $$update public.tasks set position = 7.5 where id = 'd0000000-0000-4000-8000-000000000002'$$,
  'an employee places their own task inside its column');
reset role;
select results_eq(
  $$select position from public.tasks where id = 'd0000000-0000-4000-8000-000000000002'$$,
  array[7.5::double precision], 'the chosen place is kept');

select tests.login('owner@test.local');
update public.tasks set status = 'todo' where id = 'd0000000-0000-4000-8000-000000000001';
reset role;
select ok(
  (select position < all (select position from public.tasks
                          where status = 'todo' and id <> 'd0000000-0000-4000-8000-000000000001')
   from public.tasks where id = 'd0000000-0000-4000-8000-000000000001'),
  'a task moved to another column without a place goes to the top');

select tests.login('owner@test.local');
update public.tasks set status = 'in_progress', position = 42
where id = 'd0000000-0000-4000-8000-000000000001';
reset role;
select results_eq(
  $$select position from public.tasks where id = 'd0000000-0000-4000-8000-000000000001'$$,
  array[42::double precision], 'a task dropped at a place in another column keeps that place');

select tests.login('owner@test.local');
insert into public.tasks (id, project_id, title, status)
values ('d0000000-0000-4000-8000-000000000099', 'b0000000-0000-4000-8000-000000000001', 'New', 'todo');
reset role;
select ok(
  (select position < all (select position from public.tasks
                          where status = 'todo' and id <> 'd0000000-0000-4000-8000-000000000099')
   from public.tasks where id = 'd0000000-0000-4000-8000-000000000099'),
  'a new task goes to the top of its column');

select * from finish();
rollback;
