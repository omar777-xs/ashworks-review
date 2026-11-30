-- Stronger passwords (migration stronger_passwords): 10+ characters with a letter and a digit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select tests.login('owner@test.local');
select throws_ok(
  $$ select public.create_account('pw1@test.local', 'Short-1', '', 'employee') $$,
  'weak_password', 'fewer than 10 characters is refused');
select throws_ok(
  $$ select public.create_account('pw2@test.local', 'OnlyLettersHere', '', 'employee') $$,
  'weak_password', 'a password without a digit is refused');
select throws_ok(
  $$ select public.create_account('pw3@test.local', '1234567890', '', 'employee') $$,
  'weak_password', 'a password without a letter is refused');
select lives_ok(
  $$ select public.create_account('pw4@test.local', 'Strong-Pass-10', '', 'employee') $$,
  '10+ characters with letters and digits is accepted');
select throws_ok(
  $$ select public.set_temp_password('a0000000-0000-4000-8000-000000000005', 'weakpass') $$,
  'weak_password', 'temporary passwords follow the same rule');

select * from finish();
rollback;
