-- Split "for all" write policies so SELECT has a single permissive policy per table (advisor 0006).
do $$
declare
  r record;
begin
  for r in select * from (values
    ('teams',          '(select private.has_permission(''manage_users''))'),
    ('team_members',   '(select private.has_permission(''manage_users''))'),
    ('admin_permissions', '(select private.is_owner())'),
    ('review_phases',  '(select private.is_owner())'),
    ('project_members','(select private.has_permission(''manage_projects'')) and (select private.can_see_project(project_id))'),
    ('deliverables',   '(select private.has_permission(''manage_projects'')) and (select private.can_see_project(project_id))'),
    ('task_assignees', '(select private.has_permission(''manage_tasks''))'),
    ('client_assets',  '(select private.has_permission(''manage_clients''))')
  ) as v(tbl, expr)
  loop
    execute format('drop policy %I on public.%I', r.tbl || '_write', r.tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)', r.tbl || '_insert', r.tbl, r.expr);
    execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', r.tbl || '_update', r.tbl, r.expr, r.expr);
    execute format('create policy %I on public.%I for delete to authenticated using (%s)', r.tbl || '_delete', r.tbl, r.expr);
  end loop;
end $$;

-- Platform helper that should not be callable through the API (advisors 0028/0029).
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
