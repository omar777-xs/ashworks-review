-- Test data for the local database that the CI tests start (supabase start / db reset).
-- Never run this against the real project. The password is a test value for this local copy only.
--
-- People:   owner@test.local (owner), admin@test.local (admin, every permission),
--           limited@test.local (admin, manage_tasks only), emp1@test.local, emp2@test.local (employees)
-- Client:   one client with a contact phone (client_private)
-- Projects: P1 (emp1 is a member), P2 (sensitive, no employees), P3 (emp2 is a member)
-- Tasks:    T1 in P1 for emp1 (in review, type Post), T2 in P3 for emp2, T3 in P2 (sensitive) for emp2
-- Team:     Test Team = emp1 (leader) + emp2
-- Attendance: emp1 yesterday, not approved yet

do $$
declare
  person record;
begin
  for person in
    select * from (values
      ('a0000000-0000-4000-8000-000000000001'::uuid, 'owner@test.local', 'Test Owner', 'owner'),
      ('a0000000-0000-4000-8000-000000000002'::uuid, 'admin@test.local', 'Test Admin', 'admin'),
      ('a0000000-0000-4000-8000-000000000003'::uuid, 'limited@test.local', 'Test Limited', 'admin'),
      ('a0000000-0000-4000-8000-000000000004'::uuid, 'emp1@test.local', 'Test Employee 1', 'employee'),
      ('a0000000-0000-4000-8000-000000000005'::uuid, 'emp2@test.local', 'Test Employee 2', 'employee')
    ) as t (id, email, full_name, role)
  loop
    -- Same shape as public.create_account(); the profile is made by the auth trigger.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values (
      '00000000-0000-0000-0000-000000000000', person.id, 'authenticated', 'authenticated', person.email,
      extensions.crypt('Test-Only-Password-1', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', person.role),
      jsonb_build_object('full_name', person.full_name), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
    values (gen_random_uuid(), person.id, person.id::text, 'email',
            jsonb_build_object('sub', person.id::text, 'email', person.email, 'email_verified', true), now(), now());
  end loop;
end $$;

insert into public.admin_permissions (profile_id, permission)
select 'a0000000-0000-4000-8000-000000000002', p
from unnest(array['manage_users', 'manage_clients', 'manage_projects', 'manage_tasks',
                  'approve_tasks', 'view_attendance', 'manage_requests']) as p;
insert into public.admin_permissions (profile_id, permission)
values ('a0000000-0000-4000-8000-000000000003', 'manage_tasks');

insert into public.clients (id, name) values ('c0000000-0000-4000-8000-000000000001', 'Test Client');
insert into public.client_private (client_id, contact_name, contact_phone, notes)
values ('c0000000-0000-4000-8000-000000000001', 'Client Contact', '+20 100 000 0000', 'Internal note');

insert into public.projects (id, client_id, name, is_sensitive) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Project One', false),
  ('b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Secret Project', true),
  ('b0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Project Three', false);
insert into public.project_members (project_id, profile_id) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000005');

insert into public.tasks (id, project_id, title, status, due_date, task_type_id) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Task One', 'in_review',
   current_date + 3, (select id from public.task_types where name_en = 'Post')),
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000003', 'Task Two', 'todo',
   current_date + 3, (select id from public.task_types where name_en = 'Reel')),
  ('d0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'Secret Task', 'todo',
   current_date + 3, (select id from public.task_types where name_en = 'Video'));
insert into public.task_assignees (task_id, profile_id) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005'),
  -- emp2 is also on the sensitive task: teammates must never see it on "My team".
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000005');

-- One team: emp1 (leader) and emp2.
insert into public.teams (id, name) values ('f0000000-0000-4000-8000-000000000001', 'Test Team');
insert into public.team_members (team_id, profile_id, is_leader) values
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', true),
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000005', false);

-- The attendance guard forces "today" for anyone without view_attendance; the leave-sync
-- switch lets this seed write a past day, as the accepted-leave trigger does.
do $$
begin
  perform set_config('app.leave_sync', 'on', true);
  insert into public.attendance (profile_id, work_date, check_in, status)
  values ('a0000000-0000-4000-8000-000000000004', current_date - 1, now() - interval '1 day', 'present');
end $$;

-- Helper for the database tests: act as one of the people above until the transaction ends.
-- Call it as the superuser (after `reset role`).
create schema if not exists tests;
create function tests.login(p_email text) returns void
language plpgsql as $$
declare
  uid uuid := (select id from auth.users where email = p_email);
begin
  if uid is null then
    raise exception 'no test user %', p_email;
  end if;
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'email', p_email)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant usage on schema tests to authenticated;

-- Two devices per account (migration device_limit): the browser tests sign the same people in
-- from many fresh browsers, so the local CI database allows many. supabase/tests sets it back.
create or replace function private.device_limit() returns int
language sql stable set search_path = '' as $$ select 1000 $$;
