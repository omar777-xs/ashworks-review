-- Two devices per account (migration device_limit).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- The CI seed allows many devices for the browser tests; test the real limit.
create or replace function private.device_limit() returns int
language sql stable set search_path = '' as $$ select 2 $$;

select tests.login('emp1@test.local');
select ok(public.claim_device(repeat('a', 64), 'Chrome · Android'), 'the first browser is let in');
select ok(public.claim_device(repeat('b', 64), 'Safari · iPhone'), 'the second browser is let in');
select ok(not public.claim_device(repeat('c', 64), 'Chrome · Windows'), 'a third browser is refused');
select is(
  (select count(*) from public.notifications where type = 'device_blocked')::int, 1,
  'the person gets a device_blocked notification');
select ok(public.claim_device(repeat('a', 64), 'Chrome · Android'), 'a known browser still gets in');

reset role;
select tests.login('emp2@test.local');
select is((select count(*) from public.user_devices)::int, 0, 'nobody sees another person''s devices');

reset role;
select tests.login('emp1@test.local');
delete from public.user_devices where label = 'Safari · iPhone';
select ok(public.claim_device(repeat('c', 64), 'Chrome · Windows'), 'removing a device frees its place');

reset role;
select tests.login('owner@test.local');
select is(
  (select count(*) from public.user_devices where profile_id = 'a0000000-0000-4000-8000-000000000004')::int, 2,
  'an owner sees each person''s devices');

select * from finish();
rollback;
