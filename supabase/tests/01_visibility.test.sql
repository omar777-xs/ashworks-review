-- Who sees which projects and tasks. People and data come from supabase/seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select tests.login('emp1@test.local');
select results_eq('select count(*) from public.tasks', array[1::bigint],
  'an employee sees only the tasks of their projects');
select results_eq('select count(*) from public.projects', array[1::bigint],
  'an employee sees only their own projects');
select results_eq(
  $$select count(*) from public.projects where id = 'b0000000-0000-4000-8000-000000000002'$$,
  array[0::bigint], 'an employee never sees a sensitive project');
select throws_ok(
  $$insert into public.notifications (profile_id, type, title)
    values ('a0000000-0000-4000-8000-000000000004', 'test', 'test')$$,
  '42501', null, 'nobody writes notifications through the API');

reset role;
select tests.login('emp2@test.local');
select results_eq(
  $$select count(*) from public.tasks where id = 'd0000000-0000-4000-8000-000000000001'$$,
  array[0::bigint], 'an employee cannot see a teammate''s task');

reset role;
select tests.login('limited@test.local');
select results_eq('select count(*) from public.projects where is_sensitive', array[0::bigint],
  'an admin does not see sensitive projects');
select results_eq('select count(*) from public.projects', array[2::bigint],
  'an admin sees every other project');

reset role;
select tests.login('owner@test.local');
select results_eq('select count(*) from public.projects', array[3::bigint],
  'an owner sees every project, sensitive included');
select results_eq('select count(*) from public.tasks', array[3::bigint],
  'an owner sees every task');

select * from finish();
rollback;
