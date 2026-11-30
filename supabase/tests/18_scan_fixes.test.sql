-- Security scan fixes (migration scan_fixes): stored addresses must be http(s) in the database.
-- emp1 is assigned to Task One (seed) and may change its Drive link.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select tests.login('emp1@test.local');
select throws_ok(
  $$ update public.tasks set drive_url = 'javascript:alert(document.cookie)'
     where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'a task Drive link cannot be a javascript: address');
select lives_ok(
  $$ update public.tasks set drive_url = 'https://drive.google.com/drive/folders/abc'
     where id = 'd0000000-0000-4000-8000-000000000001' $$,
  'an https Drive link still works');

reset role;
select tests.login('owner@test.local');
select throws_ok(
  $$ insert into public.client_assets (client_id, kind, title, url)
     values ('c0000000-0000-4000-8000-000000000001', 'previous_work', 'Bad', 'javascript:alert(1)') $$,
  '23514', null, 'a client link cannot be a javascript: address');
reset role;
select ok(
  exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
          and policyname = 'avatars_insert_own' and with_check like '%avatar_files%'),
  'photo uploads are capped per person');

select * from finish();
rollback;
