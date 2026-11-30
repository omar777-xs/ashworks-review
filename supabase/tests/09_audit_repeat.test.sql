-- Audit log (owners read it, nobody writes it) and recurring tasks.
-- Task Two belongs to emp2 (todo); Task One to emp1 (in review).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Audit log
select tests.login('owner@test.local');
update public.profiles set full_name = 'Renamed Employee'
where id = 'a0000000-0000-4000-8000-000000000005';
delete from public.tasks where id = 'd0000000-0000-4000-8000-000000000003';
reset role;
select ok(
  exists (select 1 from public.audit_log
          where action = 'account_renamed' and subject = 'Renamed Employee'
            and actor = 'a0000000-0000-4000-8000-000000000001'),
  'renaming a person is logged with who did it');
select ok(
  exists (select 1 from public.audit_log where action = 'task_deleted' and subject = 'Secret Task'),
  'deleting a task is logged with its title');

select tests.login('owner@test.local');
select isnt_empty($$select id from public.audit_log$$, 'an owner reads the log');
reset role;
select tests.login('admin@test.local');
select is_empty($$select id from public.audit_log$$, 'an admin does not see the log');
reset role;
select tests.login('emp1@test.local');
select throws_ok(
  $$insert into public.audit_log (action, subject) values ('fake', 'x')$$,
  '42501', null, 'nobody writes the log through the API');

-- Recurring tasks
reset role;
select tests.login('emp2@test.local');
select throws_ok(
  $$update public.tasks set repeat = 'weekly' where id = 'd0000000-0000-4000-8000-000000000002'$$,
  '42501', null, 'an employee cannot make a task repeat');

reset role;
select tests.login('owner@test.local');
update public.tasks set repeat = 'monthly' where id = 'd0000000-0000-4000-8000-000000000002';
reset role;
select results_eq(
  $$select repeat_on from public.tasks where id = 'd0000000-0000-4000-8000-000000000002'$$,
  $$select ((now() at time zone 'Africa/Cairo')::date + interval '1 month')::date$$,
  'the next copy is due one period after the repeat was set');

-- Pretend the date has come, then run the daily job. The schedule trigger keeps repeat_on
-- unless the repeat itself changes, so it is switched off for this one update.
alter table public.tasks disable trigger tasks_repeat_schedule;
update public.tasks set repeat_on = (now() at time zone 'Africa/Cairo')::date
where id = 'd0000000-0000-4000-8000-000000000002';
alter table public.tasks enable trigger tasks_repeat_schedule;
select private.repeat_tasks();
select results_eq(
  $$select count(*)::int from public.tasks t
    join public.task_assignees a on a.task_id = t.id
    where t.title = 'Task Two' and t.status = 'todo' and t.repeat = 'monthly'
      and t.id <> 'd0000000-0000-4000-8000-000000000002'
      and a.profile_id = 'a0000000-0000-4000-8000-000000000005'$$,
  array[1], 'the job makes one copy with the same person, and the repeat moves to it');
select results_eq(
  $$select repeat::text from public.tasks where id = 'd0000000-0000-4000-8000-000000000002'$$,
  array[null::text], 'the old task no longer repeats');

select * from finish();
rollback;
