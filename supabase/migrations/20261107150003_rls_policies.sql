-- Row Level Security. Every table is locked down; policies grant access per role.
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.review_phases enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_reviews enable row level security;
alter table public.attendance enable row level security;
alter table public.requests enable row level security;
alter table public.notifications enable row level security;
alter table public.client_assets enable row level security;
alter table public.deliverables enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.has_permission('manage_users')))
  with check (id = (select auth.uid()) or (select private.has_permission('manage_users')));

-- teams
create policy teams_select on public.teams for select to authenticated using (true);
create policy teams_write on public.teams for all to authenticated
  using ((select private.has_permission('manage_users')))
  with check ((select private.has_permission('manage_users')));
create policy team_members_select on public.team_members for select to authenticated using (true);
create policy team_members_write on public.team_members for all to authenticated
  using ((select private.has_permission('manage_users')))
  with check ((select private.has_permission('manage_users')));

-- admin_permissions: owners manage, admins read their own
create policy admin_permissions_select on public.admin_permissions for select to authenticated
  using ((select private.is_owner()) or profile_id = (select auth.uid()));
create policy admin_permissions_write on public.admin_permissions for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- review phase names: everyone reads, owners edit
create policy review_phases_select on public.review_phases for select to authenticated using (true);
create policy review_phases_write on public.review_phases for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- clients
create policy clients_select on public.clients for select to authenticated
  using ((select private.can_see_client(id)));
create policy clients_insert on public.clients for insert to authenticated
  with check ((select private.has_permission('manage_clients')));
create policy clients_update on public.clients for update to authenticated
  using ((select private.has_permission('manage_clients')))
  with check ((select private.has_permission('manage_clients')));
create policy clients_delete on public.clients for delete to authenticated
  using ((select private.is_owner()));

-- projects (sensitive projects: owners only)
create policy projects_select on public.projects for select to authenticated
  using ((select private.can_see_project(id)));
create policy projects_insert on public.projects for insert to authenticated
  with check ((select private.is_owner())
    or ((select private.has_permission('manage_projects')) and not is_sensitive));
create policy projects_update on public.projects for update to authenticated
  using ((select private.is_owner())
    or ((select private.has_permission('manage_projects')) and not is_sensitive))
  with check ((select private.is_owner())
    or ((select private.has_permission('manage_projects')) and not is_sensitive));
create policy projects_delete on public.projects for delete to authenticated
  using ((select private.is_owner()));

create policy project_members_select on public.project_members for select to authenticated
  using ((select private.can_see_project(project_id)));
create policy project_members_write on public.project_members for all to authenticated
  using ((select private.has_permission('manage_projects')) and (select private.can_see_project(project_id)))
  with check ((select private.has_permission('manage_projects')) and (select private.can_see_project(project_id)));

-- tasks
create policy tasks_select on public.tasks for select to authenticated
  using ((select private.can_view_task(id, project_id)));
create policy tasks_insert on public.tasks for insert to authenticated
  with check ((select private.has_permission('manage_tasks')) and (select private.can_see_project(project_id)));
create policy tasks_update on public.tasks for update to authenticated
  using ((select private.can_view_task(id, project_id)))
  with check ((select private.can_view_task(id, project_id)));
create policy tasks_delete on public.tasks for delete to authenticated
  using ((select private.has_permission('manage_tasks')) and (select private.can_see_project(project_id)));

create policy task_assignees_select on public.task_assignees for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and (select private.can_view_task(t.id, t.project_id))));
create policy task_assignees_write on public.task_assignees for all to authenticated
  using ((select private.has_permission('manage_tasks')))
  with check ((select private.has_permission('manage_tasks')));

create policy task_reviews_select on public.task_reviews for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and (select private.can_view_task(t.id, t.project_id))));
create policy task_reviews_insert on public.task_reviews for insert to authenticated
  with check ((select private.has_permission('manage_tasks')));

-- attendance
create policy attendance_select on public.attendance for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.has_permission('view_attendance')));
create policy attendance_insert on public.attendance for insert to authenticated
  with check (profile_id = (select auth.uid()) or (select private.is_owner()));
create policy attendance_update on public.attendance for update to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_owner()))
  with check (profile_id = (select auth.uid()) or (select private.is_owner()));
create policy attendance_delete on public.attendance for delete to authenticated
  using ((select private.is_owner()));

-- requests and issues
create policy requests_select on public.requests for select to authenticated
  using (created_by = (select auth.uid()) or assigned_to = (select auth.uid())
    or (select private.has_permission('manage_requests')));
create policy requests_insert on public.requests for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy requests_update on public.requests for update to authenticated
  using (created_by = (select auth.uid()) or (select private.has_permission('manage_requests')))
  with check (created_by = (select auth.uid()) or (select private.has_permission('manage_requests')));
create policy requests_delete on public.requests for delete to authenticated
  using ((select private.is_owner()));

-- notifications: own only; staff can create
create policy notifications_select on public.notifications for select to authenticated
  using (profile_id = (select auth.uid()));
create policy notifications_insert on public.notifications for insert to authenticated
  with check ((select private.is_staff()));
create policy notifications_update on public.notifications for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated
  using (profile_id = (select auth.uid()));

-- client page data
create policy client_assets_select on public.client_assets for select to authenticated
  using ((select private.can_see_client(client_id)));
create policy client_assets_write on public.client_assets for all to authenticated
  using ((select private.has_permission('manage_clients')))
  with check ((select private.has_permission('manage_clients')));
create policy deliverables_select on public.deliverables for select to authenticated
  using ((select private.can_see_project(project_id)));
create policy deliverables_write on public.deliverables for all to authenticated
  using ((select private.has_permission('manage_projects')) and (select private.can_see_project(project_id)))
  with check ((select private.has_permission('manage_projects')) and (select private.can_see_project(project_id)));

-- anon gets nothing; notifications: users may only flip read_at
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
