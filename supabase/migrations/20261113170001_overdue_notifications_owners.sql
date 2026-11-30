-- Overdue tasks also notify every owner (once per task and due date), not only the assignees.
create or replace function private.notify_overdue_tasks() returns void
language plpgsql security definer set search_path = '' as $$
declare
  cairo timestamp := now() at time zone 'Africa/Cairo';
begin
  -- The job runs every hour so it follows Cairo's clock through daylight saving; it acts from 09:00.
  if extract(hour from cairo) < 9 then
    return;
  end if;

  insert into public.notifications (profile_id, type, title, body, link)
  select distinct r.profile_id, 'task_overdue', 'task_overdue', t.title, '/tasks/' || t.id
  from public.tasks t
  cross join lateral (
    select a.profile_id from public.task_assignees a where a.task_id = t.id
    union
    select o.id from public.profiles o where o.role = 'owner'
  ) r
  join public.profiles p on p.id = r.profile_id and p.is_active
  where t.status <> 'done'
    and t.due_date < cairo::date
    and not exists (
      select 1 from public.notifications n
      where n.profile_id = r.profile_id
        and n.type = 'task_overdue'
        and n.link = '/tasks/' || t.id
        -- sent after this due date had passed, so a moved due date is notified again
        and (n.created_at at time zone 'Africa/Cairo')::date > t.due_date
    );
end $$;
revoke execute on function private.notify_overdue_tasks() from public, anon, authenticated;
