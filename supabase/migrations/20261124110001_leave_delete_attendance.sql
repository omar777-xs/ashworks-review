-- Deleting an accepted leave request also removes the leave days it wrote to attendance
--. Days an approver has since changed to another status stay.
create function private.after_request_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.kind::text = 'leave' and old.status = 'resolved' and old.created_by is not null then
    delete from public.attendance
    where profile_id = old.created_by
      and work_date between old.starts_on and old.ends_on
      and status = 'leave';
  end if;
  return old;
end $$;
create trigger requests_after_delete after delete on public.requests
  for each row execute function private.after_request_delete();
