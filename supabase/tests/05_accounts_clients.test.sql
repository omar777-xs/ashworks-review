-- Accounts (create, email limits, profile email) and client contact details.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- create_account
select tests.login('emp1@test.local');
select throws_ok(
  $$select public.create_account('new1@test.local', 'Long-Enough-1', 'New One', 'employee')$$,
  '42501', null, 'an employee cannot create accounts');
reset role;
select tests.login('limited@test.local');
select throws_ok(
  $$select public.create_account('new2@test.local', 'Long-Enough-1', 'New Two', 'employee')$$,
  '42501', null, 'an admin without manage_users cannot create accounts');
reset role;
select tests.login('admin@test.local');
select lives_ok(
  $$select public.create_account('new3@test.local', 'Long-Enough-1', 'New Three', 'employee')$$,
  'an admin with manage_users creates an employee');
select throws_ok(
  $$select public.create_account('new4@test.local', 'Long-Enough-1', 'New Four', 'owner')$$,
  '42501', null, 'an admin cannot create an owner');
select throws_ok(
  $$update public.profiles set email = 'fake@test.local' where id = 'a0000000-0000-4000-8000-000000000005'$$,
  '42501', null, 'the profile email cannot differ from the sign-in email');

-- change_my_email: once every 14 days
reset role;
select tests.login('emp2@test.local');
select lives_ok($$select public.change_my_email('emp2.new@test.local')$$, 'a person changes their email');
select throws_ok($$select public.change_my_email('emp2.again@test.local')$$, 'P0001', 'too_soon',
  'a second change within 14 days is refused');
reset role;
select ok(
  (select email = 'emp2.new@test.local' from public.profiles where id = 'a0000000-0000-4000-8000-000000000005'),
  'the profile follows the new sign-in email');

-- client_private: owners and admins only
select tests.login('emp1@test.local');
select results_eq('select count(*) from public.client_private', array[0::bigint],
  'an employee cannot read client contact details');
select results_eq('select count(*) from public.clients', array[1::bigint],
  'an employee still sees the client of their project');
reset role;
select tests.login('limited@test.local');
update public.client_private set contact_phone = '000';
reset role;
select ok(
  (select contact_phone = '+20 100 000 0000' from public.client_private),
  'an admin without manage_clients cannot change contact details');
select tests.login('admin@test.local');
select results_eq('select count(*) from public.client_private', array[1::bigint],
  'an admin reads client contact details');

select * from finish();
rollback;
