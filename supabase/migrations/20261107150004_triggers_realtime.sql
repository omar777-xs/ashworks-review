-- New auth users get a profile (role employee). Owners are promoted manually.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Only owners change roles; is_active needs manage_users. Server/service calls (no uid) pass.
create function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.role is distinct from old.role and not private.is_owner() then
    raise exception 'only owners can change roles' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active and not private.has_permission('manage_users') then
    raise exception 'not allowed to change active state' using errcode = '42501';
  end if;
  if new.email is distinct from old.email and not private.has_permission('manage_users') then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger guard_profile_update before update on public.profiles
  for each row execute function private.guard_profile_update();

-- Employees cannot mark Done and can only change status/position/drive link.
create function private.guard_task_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.status = 'done' and old.status is distinct from 'done'
       and not private.has_permission('approve_tasks') then
      raise exception 'only approvers can mark a task done' using errcode = '42501';
    end if;
    if new.status = 'changes_requested' and old.status is distinct from 'changes_requested'
       and not private.has_permission('manage_tasks') then
      raise exception 'only reviewers can request changes' using errcode = '42501';
    end if;
    if not private.has_permission('manage_tasks') and (
      new.project_id, new.title, new.description, new.priority, new.due_date,
      new.review_round, new.review_phase, new.created_by
    ) is distinct from (
      old.project_id, old.title, old.description, old.priority, old.due_date,
      old.review_round, old.review_phase, old.created_by
    ) then
      raise exception 'you can only change status, position and drive link' using errcode = '42501';
    end if;
  end if;
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger guard_task_update before update on public.tasks
  for each row execute function private.guard_task_update();

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

alter publication supabase_realtime add table public.notifications, public.tasks, public.attendance;
