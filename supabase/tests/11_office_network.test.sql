-- Check-in only from the office network (migrations office_network, office_network_button).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- The browser's address, as Cloudflare passes it to the API.
create function pg_temp.from_ip(ip text) returns void language sql as $$
  select set_config('request.headers', json_build_object('cf-connecting-ip', ip)::text, true)
$$;
-- Save the current address as the office network; the saved networks, newest first.
create function pg_temp.save() returns text[] language sql as $$
  select array_agg(network) from public.add_office_network()
$$;

select tests.login('emp2@test.local');
select pg_temp.from_ip('198.51.100.7');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000005', '2020-01-01', now(), 'present')$$,
  'with no office network saved, check-in works from anywhere');

select throws_ok(
  $$select pg_temp.save()$$,
  '42501', null, 'an employee cannot save the office network');

reset role;
select tests.login('limited@test.local');
select pg_temp.from_ip('192.0.2.1');
select is(pg_temp.save(), array['192.0.2.1/32'], 'any admin saves the office address');

reset role;
select tests.login('owner@test.local');
select pg_temp.from_ip('192.0.2.2');
select is(array_length(pg_temp.save(), 1), 2, 'an owner saves a second address');
select pg_temp.from_ip('192.0.2.3');
select is(
  pg_temp.save(), array['192.0.2.3/32', '192.0.2.2/32', '192.0.2.1/32'],
  'each save adds the new address, newest first');
select pg_temp.from_ip('203.0.113.5');
select is(
  pg_temp.save(), array['203.0.113.5/32', '192.0.2.3/32', '192.0.2.2/32'],
  'a 4th address removes the oldest: the newest 3 stay');
select pg_temp.from_ip('192.0.2.2');
select is(
  pg_temp.save(), array['192.0.2.2/32', '203.0.113.5/32', '192.0.2.3/32'],
  'saving a saved address again only makes it the newest');
select pg_temp.from_ip('2001:db8:1:2:aaaa:bbbb:cccc:dddd');
select is(
  (pg_temp.save())[1], '2001:db8:1:2::/64', 'an IPv6 office network is saved as its /64');
select is(
  (select count(*) from public.office_networks where family(network) = 4)::int, 3,
  'saving IPv6 keeps the 3 IPv4 addresses');

reset role;
select tests.login('emp1@test.local');
select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000004', '2020-01-01', now(), 'present')$$,
  '42501', 'not_office', 'an employee cannot check in from another network');

select pg_temp.from_ip('2001:db8:1:2:1111:2222:3333:4444');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000004', '2020-01-01', now(), 'present')$$,
  'another device on the office IPv6 network checks in');

-- Check-out too (office_checkout_record_anywhere). The check-in above landed on today (Cairo).
select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$update public.attendance set check_out = now()
    where profile_id = 'a0000000-0000-4000-8000-000000000004'
      and work_date = (now() at time zone 'Africa/Cairo')::date$$,
  '42501', 'not_office', 'an employee cannot check out from another network');
select pg_temp.from_ip('2001:db8:1:2:1111:2222:3333:4444');
select lives_ok(
  $$update public.attendance set check_out = now()
    where profile_id = 'a0000000-0000-4000-8000-000000000004'
      and work_date = (now() at time zone 'Africa/Cairo')::date$$,
  'an employee checks out from the office');

select is((select count(*) from public.office_networks)::int, 0, 'employees cannot read the office networks');

reset role;
select tests.login('limited@test.local');
select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000003', '2020-01-01', now(), 'present')$$,
  '42501', 'not_office', 'an admin without view_attendance also needs the office');

reset role;
select tests.login('admin@test.local');
select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000002', current_date, now(), 'present')$$,
  '42501', 'not_office', 'an approver also checks in only from the office (office_checkin_everyone)');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000005', '2020-01-02', now(), 'present')$$,
  'an approver records a day for someone else from anywhere');

reset role;
select tests.login('owner@test.local');
select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000001', current_date, now(), 'present')$$,
  '42501', 'not_office', 'an owner also checks in only from the office');
select pg_temp.from_ip('192.0.2.2');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, check_in, status)
    values ('a0000000-0000-4000-8000-000000000001', current_date, now(), 'present')$$,
  'an owner checks in from the office');

select pg_temp.from_ip('198.51.100.7');
select throws_ok(
  $$update public.attendance set check_out = now()
    where profile_id = 'a0000000-0000-4000-8000-000000000001' and work_date = current_date$$,
  '42501', 'not_office', 'an owner also checks out only from the office');
select lives_ok(
  $$insert into public.attendance (profile_id, work_date, status, approved_at)
    values ('a0000000-0000-4000-8000-000000000001', '2020-01-03', 'present', now())$$,
  'an owner records a day for themselves from anywhere');

select * from finish();
rollback;
