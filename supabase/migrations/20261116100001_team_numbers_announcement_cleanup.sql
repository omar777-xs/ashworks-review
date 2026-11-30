-- 1) Team numbers for the employee dashboard: per team the caller belongs to,
--    open tasks, overdue tasks and tasks done this month (Cairo). A task shared by two teammates
--    counts once; sensitive projects are left out, like on My team.
-- 2) Deleting an announcement also deletes the notifications it sent. New
--    notifications point at the announcement itself; older ones are matched by title and time.

create function public.team_numbers()
returns table (team_id uuid, team_name text, open int, overdue int, done_month int)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select tm.team_id
    from public.team_members tm
    where tm.profile_id = (select auth.uid())
      and private.user_role() is not null -- the caller is an active person
  ),
  team_tasks as (
    select distinct m.team_id, t.id, t.status, t.due_date, t.completed_at
    from mine m
    join public.team_members tm on tm.team_id = m.team_id
    join public.profiles p on p.id = tm.profile_id and p.is_active
    join public.task_assignees ta on ta.profile_id = tm.profile_id
    join public.tasks t on t.id = ta.task_id
    join public.projects pr on pr.id = t.project_id and not pr.is_sensitive
  )
  select
    te.id,
    te.name,
    count(tt.id) filter (where tt.status <> 'done')::int,
    count(tt.id) filter (
      where tt.status <> 'done'
        and tt.due_date < (now() at time zone 'Africa/Cairo')::date)::int,
    count(tt.id) filter (
      where tt.status = 'done'
        and tt.completed_at at time zone 'Africa/Cairo'
            >= date_trunc('month', now() at time zone 'Africa/Cairo'))::int
  from mine m
  join public.teams te on te.id = m.team_id
  left join team_tasks tt on tt.team_id = m.team_id
  group by te.id, te.name
  order by te.name
$$;
revoke execute on function public.team_numbers() from public, anon;
grant execute on function public.team_numbers() to authenticated;

create or replace function private.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  select p.id, 'announcement', 'announcement', new.title, '/announcements#' || new.id
  from public.profiles p
  where p.is_active and p.id is distinct from new.created_by;
  return new;
end $$;

create function private.forget_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n
  where n.type = 'announcement'
    and (n.link = '/announcements#' || old.id
         -- sent before notifications pointed at the announcement
         or (n.link = '/announcements' and n.body = old.title
             and n.created_at between old.created_at - interval '5 seconds'
                                  and old.created_at + interval '1 minute'));
  return old;
end $$;
create trigger announcements_forget after delete on public.announcements
  for each row execute function private.forget_announcement();
revoke execute on function private.forget_announcement() from public, anon, authenticated;

-- Notifications left behind by announcements that were already deleted.
delete from public.notifications n
where n.type = 'announcement'
  and n.link = '/announcements'
  and not exists (select 1 from public.announcements a where a.title = n.body);
