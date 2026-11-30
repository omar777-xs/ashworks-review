-- Task change history next to task_status_log (which already records status changes):
-- due date changes and people added to / removed from a task. Written only by triggers.

create table public.task_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks (id) on delete cascade,
  kind text not null check (kind in ('due_date', 'assignee_added', 'assignee_removed')),
  old_value text,
  new_value text,
  profile_id uuid references public.profiles (id) on delete set null, -- the person added or removed
  changed_by uuid references public.profiles (id) on delete set null default auth.uid(),
  changed_at timestamptz not null default now()
);
create index task_events_task_at_idx on public.task_events (task_id, changed_at desc);
create index task_events_profile_id_idx on public.task_events (profile_id);
create index task_events_changed_by_idx on public.task_events (changed_by);
alter table public.task_events enable row level security;

create policy task_events_select on public.task_events for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and (select private.can_view_task(t.id, t.project_id))));

create function private.log_task_due() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.due_date is distinct from old.due_date then
    insert into public.task_events (task_id, kind, old_value, new_value)
    values (new.id, 'due_date', old.due_date::text, new.due_date::text);
  end if;
  return new;
end $$;
create trigger tasks_log_due after update of due_date on public.tasks
  for each row execute function private.log_task_due();

create function private.log_task_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_events (task_id, kind, profile_id)
    values (new.task_id, 'assignee_added', new.profile_id);
    return new;
  end if;
  -- Skip when the whole task is being deleted (the assignee rows go with it).
  if exists (select 1 from public.tasks where id = old.task_id) then
    insert into public.task_events (task_id, kind, profile_id)
    values (old.task_id, 'assignee_removed', old.profile_id);
  end if;
  return old;
end $$;
create trigger task_assignees_log after insert or delete on public.task_assignees
  for each row execute function private.log_task_assignee();

revoke execute on function private.log_task_due(), private.log_task_assignee() from public, anon, authenticated;
