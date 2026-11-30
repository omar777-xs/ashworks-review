-- Requests and issues: priority, client link, link to the task created from them; only people with manage_requests may open them.
alter table public.requests
  add column priority public.task_priority not null default 'medium',
  add column client_id uuid references public.clients (id) on delete set null,
  add column task_id uuid references public.tasks (id) on delete set null;
create index requests_client_id_idx on public.requests (client_id);
create index requests_task_id_idx on public.requests (task_id);

drop policy requests_insert on public.requests;
create policy requests_insert on public.requests for insert to authenticated
  with check (created_by = (select auth.uid()) and (select private.has_permission('manage_requests')));
