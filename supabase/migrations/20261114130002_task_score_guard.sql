-- Points come from the task type and the completion time, so only managers may change
-- the type, and nobody may change completed_at by hand (an assignee could otherwise
-- switch a Done task to a type worth more points, or backdate it to avoid the late deduction).
create or replace function private.guard_task_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.status = 'done' and old.status is distinct from 'done'
       and not private.has_permission('approve_tasks') then
      raise exception 'only approvers can mark a task done' using errcode = '42501';
    end if;
    if old.status = 'done' and new.status <> 'done'
       and not private.has_permission('approve_tasks') then
      raise exception 'only approvers can reopen a done task' using errcode = '42501';
    end if;
    if new.status = 'changes_requested' and old.status is distinct from 'changes_requested'
       and not private.has_permission('manage_tasks') then
      raise exception 'only reviewers can request changes' using errcode = '42501';
    end if;
    if not private.has_permission('manage_tasks') and (
      new.project_id, new.title, new.description, new.priority, new.due_date,
      new.review_round, new.review_phase, new.created_by, new.task_type_id
    ) is distinct from (
      old.project_id, old.title, old.description, old.priority, old.due_date,
      old.review_round, old.review_phase, old.created_by, old.task_type_id
    ) then
      raise exception 'you can only change status, position and drive link' using errcode = '42501';
    end if;
  end if;
  -- completed_at is set only by this trigger: when a task becomes Done, cleared when it leaves Done.
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := now();
  elsif new.status = 'done' then
    new.completed_at := old.completed_at;
  else
    new.completed_at := null;
  end if;
  return new;
end $$;
