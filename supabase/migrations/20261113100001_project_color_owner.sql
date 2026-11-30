-- Only owners pick a project's colour. For anyone else the colour stays as it was
-- (a new project starts with none and gets an automatic colour in the app).
create function private.guard_project_color() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_owner() then
    new.color := case when tg_op = 'INSERT' then null else old.color end;
  end if;
  return new;
end $$;
create trigger projects_guard_color before insert or update on public.projects
  for each row execute function private.guard_project_color();
revoke execute on function private.guard_project_color() from public, anon, authenticated;
