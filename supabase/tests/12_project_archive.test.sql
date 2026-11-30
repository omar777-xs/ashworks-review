-- Task links, project fields and task types (migration project_archive).
-- Task One belongs to emp1 (Project One); Task Two belongs to emp2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- Deletes every link this person may delete; how many went.
create function pg_temp.delete_links() returns int language sql as $f$
  with d as (delete from public.task_links returning 1) select count(*)::int from d
$f$;

select tests.login('emp1@test.local');
select lives_ok(
  $$insert into public.task_links (task_id, label, url)
    values ('d0000000-0000-4000-8000-000000000001', 'Social', 'https://drive.google.com/x')$$,
  'an assignee adds a link to their task');
select throws_ok(
  $$insert into public.task_links (task_id, label, url)
    values ('d0000000-0000-4000-8000-000000000002', 'Social', 'https://drive.google.com/y')$$,
  '42501', null, 'an employee cannot add a link to a task that is not theirs');
select throws_ok(
  $$insert into public.task_links (task_id, label, url)
    values ('d0000000-0000-4000-8000-000000000001', 'Bad', 'javascript:alert(1)')$$,
  '23514', null, 'a link must be an http(s) address');

reset role;
select ok(
  (select added_by = 'a0000000-0000-4000-8000-000000000004' and round = 0
   from public.task_links where label = 'Social'),
  'the database stamps the author and the review round');

select tests.login('emp2@test.local');
select is(
  (select count(*) from public.task_links)::int, 0,
  'an employee cannot read the links of a task they cannot see');
select is(
  pg_temp.delete_links(), 0,
  'an employee cannot delete somebody else''s link');

reset role;
select tests.login('emp1@test.local');
select is(
  pg_temp.delete_links(), 1,
  'the author deletes their own link');

reset role;
select tests.login('limited@test.local');
select lives_ok(
  $$insert into public.task_types (name_ar, name_en, points, sort)
    values ('تصوير', 'تصوير', 3, 99)$$,
  'an admin with manage_tasks adds a task type');

reset role;
select tests.login('emp1@test.local');
select throws_ok(
  $$insert into public.task_types (name_ar, name_en, points, sort)
    values ('x', 'x', 50, 99)$$,
  '42501', null, 'an employee cannot add a task type');

reset role;
select tests.login('owner@test.local');
select lives_ok(
  $$update public.projects set kind = 'حملة', scope = '12 posts and 4 reels a month'
    where id = 'b0000000-0000-4000-8000-000000000001'$$,
  'an owner sets the project kind and what the client is subscribed to');

reset role;
select ok(
  (select bool_and(start_date is not null) from public.projects),
  'every project has a start date');

select * from finish();
rollback;
