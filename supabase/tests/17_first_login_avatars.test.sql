-- First sign-in password and profile photos (migration first_login_avatars).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select tests.login('owner@test.local');
select public.create_account('new.person@test.local', 'Test-Only-Password-3', '', 'employee');
reset role;
select is(
  (select must_change_password from public.profiles where email = 'new.person@test.local'),
  true, 'a new account must choose its own password');

select tests.login('new.person@test.local');
select throws_ok(
  $$ update public.profiles set must_change_password = false where email = 'new.person@test.local' $$,
  '42501', 'not allowed to change the password flag', 'nobody clears the flag by hand');
select lives_ok(
  $$ select public.change_my_password('Test-Only-Password-3', 'Test-Only-Password-4') $$,
  'choosing a new password works');
reset role;
select is(
  (select must_change_password from public.profiles where email = 'new.person@test.local'),
  false, 'and clears the flag');

select tests.login('owner@test.local');
select public.set_temp_password(
  (select id from public.profiles where email = 'new.person@test.local'), 'Test-Only-Password-5');
reset role;
select is(
  (select must_change_password from public.profiles where email = 'new.person@test.local'),
  true, 'a temporary password sets it again');

-- Photos: only your own folder, only a .webp file with a random name.
select tests.login('emp1@test.local');
select lives_ok(
  $$ update public.profiles
     set avatar_url = 'a0000000-0000-4000-8000-000000000004/0f1e2d3c-photo.webp'
     where id = 'a0000000-0000-4000-8000-000000000004' $$,
  'a person sets their own photo');
select throws_ok(
  $$ update public.profiles
     set avatar_url = 'a0000000-0000-4000-8000-000000000005/0f1e2d3c-photo.webp'
     where id = 'a0000000-0000-4000-8000-000000000004' $$,
  'invalid_photo', 'a photo from someone else''s folder is refused');
reset role;
select is(
  (select public from storage.buckets where id = 'avatars'), true,
  'the photo bucket exists');

select * from finish();
rollback;
