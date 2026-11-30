-- Security scan fixes (2026-11-23).
-- 1. Every stored web address is checked in the database, not only in the app: an assignee may
--    change a task's Drive link through the API, and a "javascript:" address there would run in
--    the browser of whoever clicks it. Same rule as task_links.url.
alter table public.tasks
  add constraint tasks_drive_url_check
  check (drive_url ~ '^https?://\S+$' and char_length(drive_url) <= 500);
alter table public.client_assets
  add constraint client_assets_url_check
  check (url ~ '^https?://\S+$' and char_length(url) <= 500);
alter table public.clients
  add constraint clients_logo_url_check
  check (logo_url ~ '^https?://\S+$' and char_length(logo_url) <= 500);

-- 2. Photos: at most 5 files in a person's folder (the app keeps one and removes the old one), so
--    nobody can fill the free storage by uploading in a loop.
create or replace function private.avatar_files(p_owner uuid) returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select count(*)::integer from storage.objects o
  where o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = p_owner::text
$$;
revoke all on function private.avatar_files(uuid) from public, anon;
grant execute on function private.avatar_files(uuid) to authenticated;

drop policy avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.user_role()) is not null
              and private.avatar_files((select auth.uid())) < 5);
