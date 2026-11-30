-- Announcements: owners and admins post one message to everyone (a meeting, a new client, a policy).
-- Everyone active reads them; posting notifies every active person except the author.

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text check (char_length(body) <= 4000),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index announcements_created_at_idx on public.announcements (created_at desc);
create index announcements_created_by_idx on public.announcements (created_by);
alter table public.announcements enable row level security;

create policy announcements_select on public.announcements for select to authenticated
  using ((select private.user_role()) is not null);
create policy announcements_insert on public.announcements for insert to authenticated
  with check ((select private.is_staff()) and created_by = (select auth.uid()));
create policy announcements_delete on public.announcements for delete to authenticated
  using ((select private.is_staff()));

create function private.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  select p.id, 'announcement', 'announcement', new.title, '/announcements'
  from public.profiles p
  where p.is_active and p.id is distinct from new.created_by;
  return new;
end $$;
create trigger announcements_notify after insert on public.announcements
  for each row execute function private.notify_announcement();
revoke execute on function private.notify_announcement() from public, anon, authenticated;
