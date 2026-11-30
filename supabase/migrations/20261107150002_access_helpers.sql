-- Access helpers used by RLS. They live in the private schema (not exposed by the API).
create function private.user_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and is_active
$$;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.user_role() = 'owner', false)
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.user_role() in ('owner', 'admin'), false)
$$;

-- Owners always pass; admins pass only with the explicit permission.
create function private.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner() or exists (
    select 1
    from public.admin_permissions ap
    join public.profiles pr on pr.id = ap.profile_id
    where ap.profile_id = (select auth.uid())
      and ap.permission = p
      and pr.role = 'admin'
      and pr.is_active
  )
$$;

create function private.project_is_sensitive(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_sensitive from public.projects where id = pid), false)
$$;

create function private.can_see_project(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case private.user_role()
    when 'owner' then true
    when 'admin' then not private.project_is_sensitive(pid)
    when 'employee' then exists (
      select 1
      from public.project_members pm
      join public.projects p on p.id = pm.project_id
      where pm.project_id = pid
        and pm.profile_id = (select auth.uid())
        and not p.is_sensitive)
    else false
  end
$$;

create function private.can_see_client(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.user_role() in ('owner', 'admin'), false) or exists (
    select 1
    from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.client_id = cid
      and pm.profile_id = (select auth.uid())
      and not p.is_sensitive
      and private.user_role() = 'employee')
$$;

create function private.can_view_task(tid uuid, pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case private.user_role()
    when 'owner' then true
    when 'admin' then not private.project_is_sensitive(pid)
    when 'employee' then exists (
      select 1 from public.task_assignees ta
      where ta.task_id = tid and ta.profile_id = (select auth.uid()))
    else false
  end
$$;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
