-- Deleting a person failed with "Database error deleting user" (2026-11-22): their assignee rows
-- go with the profile, and this trigger then logged "assignee_removed" for a profile that no
-- longer exists, which breaks task_events.profile_id's foreign key. Log a removal only while both
-- the task and the person still exist; an account being deleted is not "removed from the task".
create or replace function private.log_task_assignee()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_events (task_id, kind, profile_id)
    values (new.task_id, 'assignee_added', new.profile_id);
    return new;
  end if;
  -- Skip when the whole task or the person is being deleted (the assignee rows go with it).
  if exists (select 1 from public.tasks where id = old.task_id)
     and exists (select 1 from public.profiles where id = old.profile_id) then
    insert into public.task_events (task_id, kind, profile_id)
    values (old.task_id, 'assignee_removed', old.profile_id);
  end if;
  return old;
end $$;
