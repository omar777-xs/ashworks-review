-- Comments on a task. Read and written by the task's assignees, owners, and admins with manage_tasks
-- (who can see the task). Authors delete their own comments; owners can delete any. No editing.

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index task_comments_task_created_idx on public.task_comments (task_id, created_at);
create index task_comments_author_id_idx on public.task_comments (author_id);
alter table public.task_comments enable row level security;

create function private.can_comment(tid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tasks t
    where t.id = tid
      and private.can_view_task(t.id, t.project_id)
      and (
        private.has_permission('manage_tasks')
        or exists (select 1 from public.task_assignees a
                   where a.task_id = t.id and a.profile_id = (select auth.uid()))
      )
  )
$$;
revoke execute on function private.can_comment(uuid) from public, anon;
grant execute on function private.can_comment(uuid) to authenticated;

create policy task_comments_select on public.task_comments for select to authenticated
  using ((select private.can_comment(task_id)));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.can_comment(task_id)));
create policy task_comments_delete on public.task_comments for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_owner()));

-- A new comment notifies the task's assignees and everyone who commented on it before, except the author.
create function private.notify_task_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  select distinct p.profile_id, 'task_comment', 'task_comment', t.title, '/tasks/' || t.id
  from public.tasks t
  cross join lateral (
    select a.profile_id from public.task_assignees a where a.task_id = t.id
    union
    select c.author_id from public.task_comments c where c.task_id = t.id and c.author_id is not null
  ) p
  join public.profiles pr on pr.id = p.profile_id and pr.is_active
  where t.id = new.task_id and p.profile_id is distinct from new.author_id;
  return new;
end $$;
create trigger task_comments_notify after insert on public.task_comments
  for each row execute function private.notify_task_comment();
revoke execute on function private.notify_task_comment() from public, anon, authenticated;
