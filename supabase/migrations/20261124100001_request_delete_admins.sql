-- Admins with manage_requests may delete requests too, not only owners.
-- Deletes stay in the audit log (trigger requests_audit).
drop policy requests_delete on public.requests;
create policy requests_delete on public.requests for delete to authenticated
  using ((select private.has_permission('manage_requests')));
