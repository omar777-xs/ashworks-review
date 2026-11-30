-- "My team" summary (public.team_work): Test Team = emp1 (leader) + emp2 (seed).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select tests.login('emp1@test.local');
select results_eq('select count(*) from public.team_work()', array[2::bigint],
  'an employee sees the two people of their team');
select ok(
  (select is_leader from public.team_work() where profile_id = 'a0000000-0000-4000-8000-000000000004'),
  'the leader is marked');
select results_eq(
  $$select jsonb_array_length(open_tasks) from public.team_work()
    where profile_id = 'a0000000-0000-4000-8000-000000000005'$$,
  array[1], 'a teammate''s open tasks leave out the sensitive project');
select results_eq(
  $$select open_tasks -> 0 ->> 'title' from public.team_work()
    where profile_id = 'a0000000-0000-4000-8000-000000000005'$$,
  array['Task Two'], 'the open task shows its title');

reset role;
select tests.login('limited@test.local');
select results_eq('select count(*) from public.team_work()', array[0::bigint],
  'someone outside the team sees nobody');

reset role;
set local role anon;
select throws_ok('select * from public.team_work()', '42501', null,
  'the summary is closed to anonymous visitors');

select * from finish();
rollback;
