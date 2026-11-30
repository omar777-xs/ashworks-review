-- Task guards and points. Task One (type Post, 1 point) is in review and belongs to emp1.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select tests.login('emp1@test.local');
select throws_ok(
  $$update public.tasks set status = 'done' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'an employee cannot mark their task Done');
select throws_ok(
  $$update public.tasks set task_type_id = (select id from public.task_types where name_en = 'Campaign')
    where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'an employee cannot change the task type');
select throws_ok(
  $$update public.tasks set due_date = current_date + 30 where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'an employee cannot change the due date');
select throws_ok(
  $$insert into public.score_events (profile_id, points, kind)
    values ('a0000000-0000-4000-8000-000000000004', 100, 'task')$$,
  '42501', null, 'nobody writes points through the API');

reset role;
select tests.login('owner@test.local');
select lives_ok(
  $$update public.tasks set status = 'done' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  'an owner approves the task');

reset role;
select results_eq(
  $$select coalesce(sum(points), 0)::numeric from public.score_events
    where profile_id = 'a0000000-0000-4000-8000-000000000004'$$,
  array[1::numeric], 'the assignee gets the points of the task type (Post = 1)');

-- The assignee tries to backdate the completion time of the Done task.
select tests.login('emp1@test.local');
update public.tasks set completed_at = '2020-01-01'
where id = 'd0000000-0000-4000-8000-000000000001';
reset role;
select ok(
  (select completed_at > now() - interval '1 hour' from public.tasks
   where id = 'd0000000-0000-4000-8000-000000000001'),
  'completed_at cannot be changed by hand');

select tests.login('owner@test.local');
update public.tasks set status = 'in_review' where id = 'd0000000-0000-4000-8000-000000000001';
reset role;
select results_eq(
  $$select count(*) from public.score_events where task_id = 'd0000000-0000-4000-8000-000000000001'$$,
  array[0::bigint], 'reopening a Done task removes its points');
select ok(
  (select completed_at is null from public.tasks where id = 'd0000000-0000-4000-8000-000000000001'),
  'reopening clears completed_at');

select * from finish();
rollback;
