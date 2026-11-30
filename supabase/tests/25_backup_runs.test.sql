-- Backups page (migration backup_runs): owners read the nightly runs; nobody writes through the API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.backup_runs (ok, run_url, size_bytes)
values (true, 'https://github.com/your-org/ashworks/actions/runs/1', 123456);

select throws_ok(
  $$ insert into public.backup_runs (ok, run_url) values (true, 'javascript:alert(1)') $$,
  '23514', null, 'the download link must be a GitHub address');

select tests.login('owner@test.local');
select is((select count(*) from public.backup_runs)::int, 1, 'an owner sees the backups');
select throws_ok(
  $$ insert into public.backup_runs (ok, run_url) values (true, 'https://github.com/x') $$,
  '42501', null, 'an owner cannot add a backup row through the API');

reset role;
select tests.login('admin@test.local');
select is((select count(*) from public.backup_runs)::int, 0, 'an admin does not see the backups');

reset role;
select tests.login('emp1@test.local');
select is((select count(*) from public.backup_runs)::int, 0, 'an employee does not see the backups');

select * from finish();
rollback;
