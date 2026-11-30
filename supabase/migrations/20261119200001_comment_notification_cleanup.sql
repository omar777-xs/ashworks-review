-- Deleting a comment deletes its notifications, like deleting an announcement.
-- A comment's notification now links to the comment itself (/tasks/<id>#c-<comment id>): the page
-- scrolls to it, and the link tells which notifications belong to which comment.

create or replace function private.notify_task_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  select distinct p.profile_id, 'task_comment', 'task_comment', t.title,
         '/tasks/' || t.id || '#c-' || new.id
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

create function private.forget_task_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications n
  where n.type = 'task_comment'
    and n.link = '/tasks/' || old.task_id || '#c-' || old.id;
  return old;
end $$;
create trigger task_comments_forget after delete on public.task_comments
  for each row execute function private.forget_task_comment();
revoke execute on function private.forget_task_comment() from public, anon, authenticated;
