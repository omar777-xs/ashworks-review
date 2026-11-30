-- "My team": a person sees the people of their own team(s): the titles and status of their open
-- tasks (never from a sensitive project), on-time delivery over the last 30 days (the dashboard
-- definition: closed on or before the due date, Cairo date; tasks with no due date are left out)
-- and whether they checked in today. The tasks and attendance tables stay closed to teammates by
-- RLS; this summary is the only way in, and it never returns task ids or details.

create function public.team_work()
returns table (
  profile_id uuid,
  team_id uuid,
  is_leader boolean,
  present_today boolean,
  open_tasks jsonb,
  delivered_30 int,
  on_time_30 int,
  dated_30 int
)
language sql stable security definer set search_path = '' as $$
  with people as (
    select tm.team_id, tm.profile_id, tm.is_leader
    from public.team_members mine
    join public.team_members tm on tm.team_id = mine.team_id
    join public.profiles p on p.id = tm.profile_id and p.is_active
    where mine.profile_id = (select auth.uid())
      and private.user_role() is not null -- the caller is an active person
  )
  select
    pe.profile_id,
    pe.team_id,
    pe.is_leader,
    exists (
      select 1 from public.attendance a
      where a.profile_id = pe.profile_id
        and a.work_date = (now() at time zone 'Africa/Cairo')::date
        and a.check_in is not null
    ),
    coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'status', x.status, 'project', x.project))
      from (
        select t.title, t.status, pr.name as project
        from public.task_assignees ta
        join public.tasks t on t.id = ta.task_id
        join public.projects pr on pr.id = t.project_id
        where ta.profile_id = pe.profile_id and t.status <> 'done' and not pr.is_sensitive
        order by t.due_date nulls last, t.title
        limit 10
      ) x
    ), '[]'::jsonb),
    d.delivered,
    d.on_time,
    d.dated
  from people pe
  cross join lateral (
    select
      count(*)::int as delivered,
      count(*) filter (
        where t.due_date is not null
          and (t.completed_at at time zone 'Africa/Cairo')::date <= t.due_date
      )::int as on_time,
      count(*) filter (where t.due_date is not null)::int as dated
    from public.task_assignees ta
    join public.tasks t on t.id = ta.task_id
    join public.projects pr on pr.id = t.project_id
    where ta.profile_id = pe.profile_id
      and t.status = 'done'
      and not pr.is_sensitive
      and t.completed_at >= now() - interval '30 days'
  ) d
$$;

revoke execute on function public.team_work() from public, anon;
grant execute on function public.team_work() to authenticated;
