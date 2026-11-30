-- Project archive. Work was delivered on WhatsApp and Drive has no order, so the
-- system becomes the index: every task keeps the links its people delivered, each project has a
-- page of its own, and the projects list can go back to any month.

-- 1. Links delivered on a task: any number, each with a name ("Photography", "Social"...).
-- Added by the people who can comment on the task (assignees, owners, manage_tasks admins who can
-- see it); deleted by their author or an owner; never edited (the story shows what was delivered).
create table public.task_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  url text not null check (url ~ '^https?://\S+$' and char_length(url) <= 500),
  -- The task's review round when the link was added (set by the trigger below).
  round int not null default 0,
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index task_links_task_id_idx on public.task_links (task_id, created_at);
create index task_links_added_by_idx on public.task_links (added_by);
alter table public.task_links enable row level security;
revoke all on public.task_links from anon;

create policy task_links_select on public.task_links for select to authenticated
  using (exists (
    select 1 from public.tasks t
    where t.id = task_id and private.can_view_task(t.id, t.project_id)
  ));
create policy task_links_insert on public.task_links for insert to authenticated
  with check (added_by = (select auth.uid()) and (select private.can_comment(task_id)));
create policy task_links_delete on public.task_links for delete to authenticated
  using (added_by = (select auth.uid()) or (select private.is_owner()));

-- The author, time and round come from the database, not from the request.
create function private.stamp_task_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.added_by := (select auth.uid());
  new.created_at := now();
  new.round := coalesce((select t.review_round from public.tasks t where t.id = new.task_id), 0);
  return new;
end $$;
create trigger task_links_stamp before insert on public.task_links
  for each row execute function private.stamp_task_link();
revoke execute on function private.stamp_task_link() from public, anon, authenticated;

alter publication supabase_realtime add table public.task_links;

-- 2. Projects: a start date, a kind typed freely (campaign, social media management, monthly
-- contract, bundle...) and what exactly the client is subscribed to.
alter table public.projects
  add column start_date date,
  add column kind text check (char_length(kind) <= 60),
  add column scope text check (char_length(scope) <= 2000);
-- Existing projects start on the day they were created (triggers off: nothing else changes).
alter table public.projects disable trigger user;
update public.projects set start_date = (created_at at time zone 'Africa/Cairo')::date;
alter table public.projects enable trigger user;
alter table public.projects
  alter column start_date set default (now() at time zone 'Africa/Cairo')::date,
  alter column start_date set not null;
create index projects_start_date_idx on public.projects (start_date);

-- 3. Task types: owners and admins with manage_tasks add one (with its points) from the task form.
-- Editing points and switching a type off stays with owners (Settings).
drop policy task_types_insert on public.task_types;
create policy task_types_insert on public.task_types for insert to authenticated
  with check ((select private.has_permission('manage_tasks')));

-- 4. The archive looks up tasks by the day they were approved.
create index if not exists tasks_completed_at_idx on public.tasks (completed_at)
  where completed_at is not null;
