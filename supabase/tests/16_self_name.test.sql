-- Everyone sets their own name (migration self_name).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select tests.login('emp1@test.local');
update public.profiles set full_name = '  My Own Name  '
where id = 'a0000000-0000-4000-8000-000000000004';
reset role;
select is(
  (select full_name from public.profiles where id = 'a0000000-0000-4000-8000-000000000004'),
  'My Own Name', 'a person changes their own name (trimmed)');

select tests.login('emp1@test.local');
select throws_ok(
  $$ update public.profiles set full_name = '   '
     where id = 'a0000000-0000-4000-8000-000000000004' $$,
  'invalid_name', 'a blank name is refused');
-- emp1 cannot update emp2's row at all (RLS): the name stays.
update public.profiles set full_name = 'Renamed'
where id = 'a0000000-0000-4000-8000-000000000005';
reset role;
select is(
  (select full_name from public.profiles where id = 'a0000000-0000-4000-8000-000000000005'),
  'Test Employee 2', 'nobody renames someone else without manage_users');

select tests.login('owner@test.local');
select lives_ok(
  $$ select public.create_account('No.Name@Test.local', 'Test-Only-Password-2', '', 'employee') $$,
  'an account can be created without a name');
reset role;
select is(
  (select full_name from public.profiles where email = 'no.name@test.local'),
  'no.name', 'it shows the part of the email before @');

select * from finish();
rollback;
