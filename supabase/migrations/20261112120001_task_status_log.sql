-- Task status history, so the dashboard can show how many tasks were in each status on any past day.
-- Written only by a trigger (no API write policy). History starts when this migration runs:
-- every existing task gets one row with its current status.

create table public.task_status_log (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks (id) on delete cascade,
  status public.task_status not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles (id) on delete set null default auth.uid()
);
create index task_status_log_task_at_idx on public.task_status_log (task_id, changed_at desc);
create index task_status_log_changed_at_idx on public.task_status_log (changed_at);
create index task_status_log_changed_by_idx on public.task_status_log (changed_by);
alter table public.task_status_log enable row level security;

create policy task_status_log_select on public.task_status_log for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and (select private.can_view_task(t.id, t.project_id))));

create function private.log_task_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.task_status_log (task_id, status) values (new.id, new.status);
  end if;
  return new;
end $$;
create trigger tasks_log_status after insert or update of status on public.tasks
  for each row execute function private.log_task_status();
revoke execute on function private.log_task_status() from public, anon, authenticated;

insert into public.task_status_log (task_id, status, changed_by)
select id, status, null from public.tasks;

-- Dashboard numbers at an instant: tasks per status, overdue (due before `day` and not done), open tasks per person.
-- Security invoker: RLS decides what each person counts (an employee counts their own tasks).
create function public.dashboard_tasks_at(at timestamptz, day date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with s as (
    select distinct on (l.task_id) l.task_id, l.status
    from public.task_status_log l
    where l.changed_at < at
    order by l.task_id, l.changed_at desc
  )
  select jsonb_build_object(
    'status', (select coalesce(jsonb_object_agg(x.status, x.n), '{}'::jsonb)
               from (select s.status, count(*) as n from s group by s.status) x),
    'overdue', (select count(*) from s join public.tasks t on t.id = s.task_id
                where t.due_date < day and s.status <> 'done'),
    'workload', (select coalesce(jsonb_agg(w), '[]'::jsonb) from (
                   select a.profile_id as id, p.full_name as name, count(*) as n
                   from s
                   join public.task_assignees a on a.task_id = s.task_id
                   join public.profiles p on p.id = a.profile_id
                   where s.status <> 'done'
                   group by a.profile_id, p.full_name
                   order by count(*) desc
                   limit 6) w)
  )
$$;
revoke execute on function public.dashboard_tasks_at(timestamptz, date) from public, anon;
grant execute on function public.dashboard_tasks_at(timestamptz, date) to authenticated;
