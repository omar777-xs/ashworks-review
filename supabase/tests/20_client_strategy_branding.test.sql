-- Client strategy plan and branding links (migration client_strategy_branding).
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select tests.login('owner@test.local');
select lives_ok(
  $$ update public.clients
     set strategy_url = 'https://drive.google.com/file/d/strategy',
         branding_url = 'https://www.canva.com/design/branding'
     where id = 'c0000000-0000-4000-8000-000000000001' $$,
  'an owner saves the strategy plan and branding links');
select throws_ok(
  $$ update public.clients set strategy_url = 'javascript:alert(1)'
     where id = 'c0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'a strategy link must be http(s)');

-- emp1 works on the client's project, so they read the links like the brief.
reset role;
select tests.login('emp1@test.local');
select is(
  (select branding_url from public.clients where id = 'c0000000-0000-4000-8000-000000000001'),
  'https://www.canva.com/design/branding', 'the project team sees the links');

select * from finish();
rollback;
