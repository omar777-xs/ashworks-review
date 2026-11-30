-- Push subscriptions (migration push_notifications).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select tests.login('emp1@test.local');
select lives_ok(
  $$select public.save_push_subscription('https://push.example/device-1', 'key', 'auth')$$,
  'a person turns notifications on for a device');
select is((select count(*) from public.push_subscriptions)::int, 1, 'and sees that device');

reset role;
select tests.login('emp2@test.local');
select is((select count(*) from public.push_subscriptions)::int, 0, 'nobody else sees it');
select public.save_push_subscription('https://push.example/device-1', 'key2', 'auth2');

reset role;
select is(
  (select count(*) from public.push_subscriptions where endpoint = 'https://push.example/device-1')::int,
  2, 'a shared device gets the notifications of everyone who turned them on there');

select tests.login('emp1@test.local');
select public.remove_push_subscription('https://push.example/device-1');
reset role;
select is(
  (select profile_id from public.push_subscriptions where endpoint = 'https://push.example/device-1'),
  'a0000000-0000-4000-8000-000000000005'::uuid,
  'turning them off removes only the person''s own, not the other person''s');

select * from finish();
rollback;
