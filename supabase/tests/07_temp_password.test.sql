-- An owner sets a temporary password (public.set_temp_password).
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- emp2 changed their password a moment ago, so the 7-day limit is running.
insert into private.account_changes (profile_id, password_changed_at)
values ('a0000000-0000-4000-8000-000000000005', now());

select tests.login('emp1@test.local');
select throws_ok(
  $$select public.set_temp_password('a0000000-0000-4000-8000-000000000005', 'Temporary-1')$$,
  '42501', null, 'an employee cannot set someone''s password');
reset role;
select tests.login('admin@test.local');
select throws_ok(
  $$select public.set_temp_password('a0000000-0000-4000-8000-000000000005', 'Temporary-1')$$,
  '42501', null, 'an admin, even with manage_users, cannot');
reset role;
select tests.login('owner@test.local');
select throws_ok(
  $$select public.set_temp_password('a0000000-0000-4000-8000-000000000001', 'Temporary-1')$$,
  '42501', null, 'an owner changes their own password from My profile, not here');
select throws_ok(
  $$select public.set_temp_password('a0000000-0000-4000-8000-000000000005', 'short')$$,
  'P0001', 'weak_password', 'a short password is refused');
select lives_ok(
  $$select public.set_temp_password('a0000000-0000-4000-8000-000000000005', 'Temporary-1')$$,
  'an owner sets a temporary password');
reset role;
select ok(
  (select encrypted_password = extensions.crypt('Temporary-1', encrypted_password)
   from auth.users where id = 'a0000000-0000-4000-8000-000000000005'),
  'the person signs in with the temporary password');
select ok(
  (select password_changed_at is null from private.account_changes
   where profile_id = 'a0000000-0000-4000-8000-000000000005'),
  'the person can change it right away (7-day limit cleared)');

select * from finish();
rollback;
