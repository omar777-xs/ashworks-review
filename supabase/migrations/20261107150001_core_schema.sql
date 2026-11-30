-- ASHWORKS core schema (Phase 1). RLS is enabled in the next migrations.
create schema if not exists private;

create type public.app_role as enum ('owner', 'admin', 'employee');
create type public.project_status as enum ('active', 'postponed', 'completed', 'archived');
create type public.task_status as enum ('todo', 'in_progress', 'in_review', 'changes_requested', 'done');
create type public.task_priority as enum ('low', 'medium', 'high');
create type public.review_decision as enum ('approved', 'changes_requested');
create type public.attendance_status as enum ('present', 'late', 'absent', 'leave');
create type public.request_kind as enum ('request', 'issue');
create type public.request_status as enum ('open', 'in_progress', 'resolved', 'rejected');
create type public.deliverable_status as enum ('pending', 'in_progress', 'in_review', 'done');
create type public.asset_kind as enum ('brief', 'branding', 'previous_work');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  role public.app_role not null default 'employee',
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  is_leader boolean not null default false,
  primary key (team_id, profile_id)
);
create index team_members_profile_id_idx on public.team_members (profile_id);

create table public.admin_permissions (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  permission text not null check (permission in (
    'manage_users', 'manage_clients', 'manage_projects', 'manage_tasks',
    'approve_tasks', 'view_attendance', 'manage_requests')),
  primary key (profile_id, permission)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  contact_name text,
  contact_phone text,
  notes text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_created_by_idx on public.clients (created_by);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete restrict,
  name text not null,
  status public.project_status not null default 'active',
  is_sensitive boolean not null default false,
  due_date date,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_client_id_idx on public.projects (client_id);
create index projects_is_sensitive_idx on public.projects (is_sensitive) where is_sensitive;
create index projects_created_by_idx on public.projects (created_by);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (project_id, profile_id)
);
create index project_members_profile_id_idx on public.project_members (profile_id);

create table public.review_phases (
  phase smallint primary key check (phase between 1 and 4),
  name_ar text not null,
  name_en text not null
);
insert into public.review_phases (phase, name_ar, name_en) values
  (1, 'المرحلة 1', 'Phase 1'), (2, 'المرحلة 2', 'Phase 2'),
  (3, 'المرحلة 3', 'Phase 3'), (4, 'المرحلة 4', 'Phase 4');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  position double precision not null default 0,
  review_round smallint not null default 0 check (review_round between 0 and 10),
  review_phase smallint not null default 1 references public.review_phases (phase),
  drive_url text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_project_status_idx on public.tasks (project_id, status);
create index tasks_status_position_idx on public.tasks (status, position);
create index tasks_due_date_idx on public.tasks (due_date) where due_date is not null;
create index tasks_review_phase_idx on public.tasks (review_phase);
create index tasks_created_by_idx on public.tasks (created_by);

create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (task_id, profile_id)
);
create index task_assignees_profile_id_idx on public.task_assignees (profile_id);

create table public.task_reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  round smallint not null check (round between 1 and 10),
  phase smallint not null references public.review_phases (phase),
  reviewer_id uuid references public.profiles (id) on delete set null default auth.uid(),
  decision public.review_decision not null,
  comment text,
  created_at timestamptz not null default now()
);
create index task_reviews_task_round_idx on public.task_reviews (task_id, round);
create index task_reviews_reviewer_id_idx on public.task_reviews (reviewer_id);
create index task_reviews_phase_idx on public.task_reviews (phase);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  status public.attendance_status not null default 'present',
  note text,
  unique (profile_id, work_date)
);
create index attendance_work_date_idx on public.attendance (work_date);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  kind public.request_kind not null,
  title text not null,
  body text,
  status public.request_status not null default 'open',
  created_by uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  assigned_to uuid references public.profiles (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index requests_created_by_idx on public.requests (created_by);
create index requests_assigned_status_idx on public.requests (assigned_to, status);
create index requests_project_id_idx on public.requests (project_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_profile_feed_idx on public.notifications (profile_id, read_at, created_at desc);

create table public.client_assets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind public.asset_kind not null,
  title text not null,
  url text,
  storage_path text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index client_assets_client_kind_idx on public.client_assets (client_id, kind);
create index client_assets_created_by_idx on public.client_assets (created_by);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  status public.deliverable_status not null default 'pending',
  due_date date,
  task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now()
);
create index deliverables_project_status_idx on public.deliverables (project_id, status);
create index deliverables_due_date_idx on public.deliverables (due_date) where due_date is not null;
create index deliverables_task_id_idx on public.deliverables (task_id);

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.clients for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.projects for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.tasks for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.requests for each row execute function private.set_updated_at();
