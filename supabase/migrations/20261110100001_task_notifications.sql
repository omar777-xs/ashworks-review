-- Notifications for task events. Written by triggers so the app code stays small.

create or replace function private.notify_task_assigned() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.profile_id is distinct from (select auth.uid()) then
    insert into public.notifications (profile_id, type, title, body, link)
    select new.profile_id, 'task_assigned', 'task_assigned', t.title, '/tasks/' || t.id from public.tasks t where t.id = new.task_id;
  end if;
  return new;
end $$;
create trigger task_assignees_notify after insert on public.task_assignees
  for each row execute function private.notify_task_assigned();

create or replace function private.notify_task_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  if new.status = 'in_review' then
    insert into public.notifications (profile_id, type, title, body, link)
    select p.id, 'task_review', 'task_review', new.title, '/tasks/' || new.id
    from public.profiles p
    where p.is_active and p.id is distinct from (select auth.uid())
      and (p.role = 'owner' or exists (
        select 1 from public.admin_permissions ap where ap.profile_id = p.id and ap.permission = 'approve_tasks'));
  elsif new.status in ('done', 'changes_requested') then
    insert into public.notifications (profile_id, type, title, body, link)
    select a.profile_id, case when new.status = 'done' then 'task_approved' else 'task_changes' end,
           case when new.status = 'done' then 'task_approved' else 'task_changes' end, new.title, '/tasks/' || new.id
    from public.task_assignees a
    where a.task_id = new.id and a.profile_id is distinct from (select auth.uid());
  end if;
  return new;
end $$;
create trigger tasks_notify_status after update of status on public.tasks
  for each row execute function private.notify_task_status();

revoke execute on function private.notify_task_assigned(), private.notify_task_status() from public, anon, authenticated;
