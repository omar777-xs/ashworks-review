-- Board order: one shared order per column, kept in tasks.position (lowest
-- first). Anyone who can move a task can place it anywhere in its column (guard_task_update
-- already lets employees change position). A new task, or a task moved to another column
-- without a chosen place (tap button, review, convert to task), goes to the top of the column.

create or replace function private.task_to_top() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT'
     or (new.status is distinct from old.status and new.position = old.position) then
    new.position := coalesce(
      (select min(t.position) from public.tasks t where t.status = new.status and t.id <> new.id),
      0) - 1;
  end if;
  return new;
end $$;
revoke all on function private.task_to_top() from public, anon, authenticated;

create trigger tasks_to_top before insert or update of status on public.tasks
for each row execute function private.task_to_top();

-- Start from the order the board showed until now, so no card jumps: open tasks by due date,
-- Done tasks newest first.
alter table public.tasks disable trigger set_updated_at;
update public.tasks t set position = o.n
from (
  select id, row_number() over (
    partition by status
    order by completed_at desc nulls first, due_date nulls last, created_at desc) as n
  from public.tasks
) o
where o.id = t.id;
alter table public.tasks enable trigger set_updated_at;
