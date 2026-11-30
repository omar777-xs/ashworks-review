-- Only approvers can reopen a task that is already Done (employees cannot undo an approval).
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
