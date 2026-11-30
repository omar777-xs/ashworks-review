-- Overdue tasks: once a day, after 09:00 Cairo, each assignee of an open task whose due date has passed
-- gets one notification. They are not notified again for the same due date; moving the due date
-- and missing it again sends a new one.

create extension if not exists pg_cron;

create function private.notify_overdue_tasks() returns void
language plpgsql security definer set search_path = '' as $$
declare
  cairo timestamp := now() at time zone 'Africa/Cairo';
begin
  -- The job runs every hour so it follows Cairo's clock through daylight saving; it acts from 09:00.
  if extract(hour from cairo) < 9 then
    return;
  end if;

  insert into public.notifications (profile_id, type, title, body, link)
  select a.profile_id, 'task_overdue', 'task_overdue', t.title, '/tasks/' || t.id
  from public.tasks t
  join public.task_assignees a on a.task_id = t.id
  join public.profiles p on p.id = a.profile_id and p.is_active
  where t.status <> 'done'
    and t.due_date < cairo::date
    and not exists (
      select 1 from public.notifications n
      where n.profile_id = a.profile_id
        and n.type = 'task_overdue'
        and n.link = '/tasks/' || t.id
        -- sent after this due date had passed, so a moved due date is notified again
        and (n.created_at at time zone 'Africa/Cairo')::date > t.due_date
    );
end $$;
revoke execute on function private.notify_overdue_tasks() from public, anon, authenticated;

-- Speeds up the "already notified?" check.
create index notifications_type_link_idx on public.notifications (type, link);

select cron.schedule('notify-overdue-tasks', '0 * * * *', 'select private.notify_overdue_tasks()');

-- pg_cron keeps a row per run; keep one week of them so the free database does not fill up.
select cron.schedule(
  'trim-cron-history',
  '30 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);
