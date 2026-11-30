-- A client's contact person, phone and internal notes are for owners and admins only.
-- Employees still open the client page of their projects (brief, branding, previous work,
-- Drive folder), so these three columns move out of public.clients into their own table.

create table public.client_private (
  client_id uuid primary key references public.clients (id) on delete cascade,
  contact_name text check (char_length(contact_name) <= 120),
  contact_phone text check (char_length(contact_phone) <= 40),
  notes text check (char_length(notes) <= 2000),
  updated_at timestamptz not null default now()
);
alter table public.client_private enable row level security;

create policy client_private_select on public.client_private for select to authenticated
  using ((select private.is_staff()));
create policy client_private_insert on public.client_private for insert to authenticated
  with check ((select private.has_permission('manage_clients')));
create policy client_private_update on public.client_private for update to authenticated
  using ((select private.has_permission('manage_clients')))
  with check ((select private.has_permission('manage_clients')));
-- No delete policy: the row goes with its client (on delete cascade).

create trigger set_updated_at before update on public.client_private
  for each row execute function private.set_updated_at();

insert into public.client_private (client_id, contact_name, contact_phone, notes)
select id, contact_name, contact_phone, notes
from public.clients
where contact_name is not null or contact_phone is not null or notes is not null;

alter table public.clients
  drop column contact_name,
  drop column contact_phone,
  drop column notes;
