-- Demo data for a public review / demo project. Every name, client and number here is invented.
-- Run once on an EMPTY project after all migrations (see supabase/demo/README.md), as the
-- database owner (the SQL editor or psql). Never run it on a project with real data.
--
-- Accounts (password Demo-Pass-2026 for all):
--   owner@demo.test   owner          admin@demo.test   admin (every permission)
--   sara@demo.test, karim@demo.test, mona@demo.test, youssef@demo.test,
--   nada@demo.test, omar.k@demo.test   employees

-- Demo only: many browsers per account, points counted from 60 days ago, no office network.
create or replace function private.device_limit() returns int
language sql stable set search_path = '' as $$ select 50 $$;
update public.score_rules set value = extract(epoch from now() - interval '60 days') where key = 'start';

-- People ------------------------------------------------------------------------------------
do $$
declare
  person record;
begin
  for person in
    select * from (values
      ('d1000000-0000-4000-8000-000000000001'::uuid, 'owner@demo.test', 'Layla Mansour', 'owner'),
      ('d1000000-0000-4000-8000-000000000002'::uuid, 'admin@demo.test', 'Hany Fawzy', 'admin'),
      ('d1000000-0000-4000-8000-000000000003'::uuid, 'sara@demo.test', 'Sara Hassan', 'employee'),
      ('d1000000-0000-4000-8000-000000000004'::uuid, 'karim@demo.test', 'Karim Adel', 'employee'),
      ('d1000000-0000-4000-8000-000000000005'::uuid, 'mona@demo.test', 'Mona Samir', 'employee'),
      ('d1000000-0000-4000-8000-000000000006'::uuid, 'youssef@demo.test', 'Youssef Nabil', 'employee'),
      ('d1000000-0000-4000-8000-000000000007'::uuid, 'nada@demo.test', 'Nada Fathy', 'employee'),
      ('d1000000-0000-4000-8000-000000000008'::uuid, 'omar.k@demo.test', 'Omar Khaled', 'employee')
    ) as t (id, email, full_name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values (
      '00000000-0000-0000-0000-000000000000', person.id, 'authenticated', 'authenticated', person.email,
      extensions.crypt('Demo-Pass-2026', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', person.role),
      jsonb_build_object('full_name', person.full_name), now() - interval '60 days', now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
    values (gen_random_uuid(), person.id, person.id::text, 'email',
            jsonb_build_object('sub', person.id::text, 'email', person.email, 'email_verified', true),
            now(), now());
  end loop;
end $$;

insert into public.admin_permissions (profile_id, permission)
select 'd1000000-0000-4000-8000-000000000002', p
from unnest(array['manage_users', 'manage_clients', 'manage_projects', 'manage_tasks',
                  'approve_tasks', 'view_attendance', 'manage_requests']) as p;

-- Teams ---------------------------------------------------------------------------------------
insert into public.teams (id, name) values
  ('d2000000-0000-4000-8000-000000000001', 'Design'),
  ('d2000000-0000-4000-8000-000000000002', 'Content'),
  ('d2000000-0000-4000-8000-000000000003', 'Motion & 3D')
on conflict (name) do nothing;
insert into public.team_members (team_id, profile_id, is_leader)
select t.id, m.profile_id, m.is_leader
from (values
  ('Design', 'd1000000-0000-4000-8000-000000000003'::uuid, true),
  ('Design', 'd1000000-0000-4000-8000-000000000004'::uuid, false),
  ('Content', 'd1000000-0000-4000-8000-000000000005'::uuid, true),
  ('Content', 'd1000000-0000-4000-8000-000000000007'::uuid, false),
  ('Motion & 3D', 'd1000000-0000-4000-8000-000000000006'::uuid, true),
  ('Motion & 3D', 'd1000000-0000-4000-8000-000000000008'::uuid, false)
) as m (team, profile_id, is_leader)
join public.teams t on t.name = m.team;

-- Clients and projects ------------------------------------------------------------------------
insert into public.clients (id, name, drive_url, strategy_url, branding_url) values
  ('d3000000-0000-4000-8000-000000000001', 'Nile Bakery', 'https://drive.example.com/nile', 'https://docs.example.com/nile-strategy', 'https://brand.example.com/nile'),
  ('d3000000-0000-4000-8000-000000000002', 'Cedar Fitness', 'https://drive.example.com/cedar', 'https://docs.example.com/cedar-strategy', null),
  ('d3000000-0000-4000-8000-000000000003', 'Lotus Clinics', 'https://drive.example.com/lotus', null, 'https://brand.example.com/lotus'),
  ('d3000000-0000-4000-8000-000000000004', 'Blue Harbor Cafe', null, null, null),
  ('d3000000-0000-4000-8000-000000000005', 'Atlas Realty', 'https://drive.example.com/atlas', 'https://docs.example.com/atlas-strategy', 'https://brand.example.com/atlas'),
  ('d3000000-0000-4000-8000-000000000006', 'Pixel Toys', null, null, 'https://brand.example.com/pixel');
insert into public.client_private (client_id, contact_name, contact_phone, notes)
select id, 'Contact ' || right(id::text, 1), '+20 100 000 000' || right(id::text, 1), 'Demo note'
from public.clients where id::text like 'd3000000%';

insert into public.projects (id, client_id, name, kind, scope, start_date, color, is_sensitive) values
  ('d4000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001', 'Nile Bakery: monthly social', 'monthly contract', '12 posts, 4 reels a month', current_date - 55, '#e4a853', false),
  ('d4000000-0000-4000-8000-000000000002', 'd3000000-0000-4000-8000-000000000001', 'Ramadan campaign', 'campaign', 'Campaign visuals and one video', current_date - 20, '#c2410c', false),
  ('d4000000-0000-4000-8000-000000000003', 'd3000000-0000-4000-8000-000000000002', 'Cedar Fitness: social media', 'social media management', '8 posts, 4 reels a month', current_date - 50, '#16a34a', false),
  ('d4000000-0000-4000-8000-000000000004', 'd3000000-0000-4000-8000-000000000003', 'Lotus Clinics: launch', 'campaign', 'Launch campaign, carousel series', current_date - 30, '#2563eb', false),
  ('d4000000-0000-4000-8000-000000000005', 'd3000000-0000-4000-8000-000000000004', 'Blue Harbor menu shoot', 'bundle', 'Menu photos and three reels', current_date - 15, '#0891b2', false),
  ('d4000000-0000-4000-8000-000000000006', 'd3000000-0000-4000-8000-000000000005', 'Atlas Realty: listings', 'monthly contract', 'Listing posts every week', current_date - 45, '#7c3aed', false),
  ('d4000000-0000-4000-8000-000000000007', 'd3000000-0000-4000-8000-000000000005', 'Atlas rebrand (confidential)', 'campaign', 'New identity, owners only', current_date - 10, '#111111', true),
  ('d4000000-0000-4000-8000-000000000008', 'd3000000-0000-4000-8000-000000000006', 'Pixel Toys: holiday', 'campaign', 'Holiday reels and carousels', current_date - 25, '#db2777', false);
insert into public.project_members (project_id, profile_id)
select p.id, e.id
from public.projects p
cross join lateral (
  select id from public.profiles
  where role = 'employee' and id::text like 'd1000000%'
  order by md5(p.id::text || id::text) limit 3
) e
where p.id::text like 'd4000000%' and not p.is_sensitive;

-- Tasks: 40 across the projects, every status, due dates around today -------------------------
do $$
declare
  i int;
  pid uuid;
  tid uuid;
  st public.task_status;
  types uuid[] := array(select id from public.task_types order by sort);
  projects uuid[] := array(select id from public.projects where id::text like 'd4000000%' and not is_sensitive order by id);
  titles text[] := array['Feed post', 'Story set', 'Carousel: tips', 'Reel: behind the scenes',
                         'Product video', 'Offer post', 'Testimonial reel', 'Launch carousel',
                         'Weekly recap', 'Menu highlight'];
  statuses public.task_status[] := array['todo', 'in_progress', 'in_review', 'changes_requested',
                                         'done', 'done', 'done', 'in_progress']::public.task_status[];
begin
  for i in 1..40 loop
    pid := projects[1 + (i % array_length(projects, 1))];
    tid := ('d5000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
    st := statuses[1 + (i % array_length(statuses, 1))];
    insert into public.tasks (id, project_id, title, description, status, priority, due_date, task_type_id, created_at)
    values (tid, pid, titles[1 + (i % 10)] || ' #' || i, 'Demo brief for this task.',
            case when st = 'done' then 'in_review' else st end,
            (array['low', 'medium', 'high'])[1 + (i % 3)]::public.task_priority,
            current_date + ((i % 15) - 7), types[1 + (i % array_length(types, 1))],
            now() - ((40 - i) || ' days')::interval);
    insert into public.task_assignees (task_id, profile_id)
    select tid, profile_id from public.project_members where project_id = pid
    order by md5(tid::text || profile_id::text) limit 1 + (i % 2);
    if st = 'done' then
      update public.tasks set status = 'done' where id = tid;
    end if;
  end loop;
  -- One confidential task, owners only.
  insert into public.tasks (id, project_id, title, status, priority, due_date, task_type_id)
  values ('d5000000-0000-4000-8000-000000000099', 'd4000000-0000-4000-8000-000000000007',
          'New logo directions', 'in_progress', 'high', current_date + 5, types[array_length(types, 1)]);
end $$;

-- Spread the finished tasks over the last six weeks (the guard trigger would stamp "now").
alter table public.tasks disable trigger guard_task_update;
update public.tasks
set completed_at = now() - ((abs(hashtext(id::text)) % 42) || ' days')::interval
where status = 'done' and id::text like 'd5000000%';
alter table public.tasks enable trigger guard_task_update;
-- Recount points with those dates.
select private.score_task(id) from public.tasks where status = 'done' and id::text like 'd5000000%';

-- Review history, comments and delivered links on some tasks
insert into public.task_reviews (task_id, round, phase, reviewer_id, decision, cause, comment, created_at)
select id, 1, 1, 'd1000000-0000-4000-8000-000000000001', 'changes_requested',
       (array['employee', 'client', 'new_direction'])[1 + abs(hashtext(id::text)) % 3],
       'Please adjust the colours to the brand guide.', created_at + interval '2 days'
from public.tasks where id::text like 'd5000000%' and status in ('changes_requested', 'done')
limit 12;
insert into public.task_comments (task_id, author_id, body, created_at)
select t.id, a.profile_id, 'First draft uploaded, waiting for feedback.', t.created_at + interval '1 day'
from public.tasks t join public.task_assignees a on a.task_id = t.id
where t.id::text like 'd5000000%' and t.status <> 'todo'
limit 20;
insert into public.task_links (task_id, label, url, added_by)
select t.id, 'Final files', 'https://drive.example.com/delivery/' || right(t.id::text, 4), a.profile_id
from public.tasks t join public.task_assignees a on a.task_id = t.id
where t.id::text like 'd5000000%' and t.status in ('in_review', 'done')
limit 15;

-- Attendance: the last 25 days (Fridays off), approved except the last two ---------------------
do $$
declare
  d date;
  p record;
  st public.attendance_status;
  came timestamptz;
begin
  perform set_config('app.leave_sync', 'on', true);
  for d in select generate_series(current_date - 25, current_date - 1, interval '1 day')::date loop
    continue when extract(isodow from d) = 5;
    for p in select id from public.profiles where id::text like 'd1000000%' loop
      st := case
        when abs(hashtext(p.id::text || d::text)) % 23 = 0 then 'absent'
        when abs(hashtext(p.id::text || d::text)) % 17 = 0 then 'leave'
        when abs(hashtext(p.id::text || d::text)) % 7 = 0 then 'late'
        else 'present' end;
      came := (d + time '10:00' + ((abs(hashtext(d::text || p.id::text)) % 70) || ' minutes')::interval)
              at time zone 'Africa/Cairo';
      insert into public.attendance (profile_id, work_date, check_in, check_out, status, approved_at)
      values (p.id, d,
              case when st in ('absent', 'leave') then null else came end,
              case when st in ('absent', 'leave') then null else came + interval '8 hours 40 minutes' end,
              st,
              case when d >= current_date - 2 then null else d + time '20:00' end);
    end loop;
  end loop;
end $$;

-- Requests, an announcement -------------------------------------------------------------------
insert into public.requests (kind, title, body, status, priority, created_by, client_id, project_id) values
  ('request', 'Add Arabic captions to the reels', 'The client asked for Arabic captions on every reel.', 'open', 'high',
   'd1000000-0000-4000-8000-000000000002', 'd3000000-0000-4000-8000-000000000002', 'd4000000-0000-4000-8000-000000000003'),
  ('issue', 'Shared drive is almost full', 'We need to archive last year''s files.', 'in_progress', 'medium',
   'd1000000-0000-4000-8000-000000000001', null, null);
insert into public.requests (kind, title, body, created_by, starts_on, ends_on) values
  ('leave', 'Family trip', 'Two days off next week.', 'd1000000-0000-4000-8000-000000000005', current_date + 7, current_date + 8),
  ('tools', 'Second monitor', 'A second screen for editing video.', 'd1000000-0000-4000-8000-000000000006', null, null);
insert into public.announcements (title, body, created_by) values
  ('Welcome to the demo', 'This workspace is filled with invented data. Try the board, attendance and the reports.',
   'd1000000-0000-4000-8000-000000000001');
