-- The profile email always mirrors the sign-in email. Owners and manage_users admins
-- could set it to anything, so the profile could show an address nobody signs in with.
-- Only change_my_email (which updates auth.users first) changes it now.
create or replace function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if old.role = 'owner' and old.id <> auth.uid() and not private.is_owner() then
    raise exception 'only owners can change an owner' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and not private.is_owner() then
    raise exception 'only owners can change roles' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active and not private.has_permission('manage_users') then
    raise exception 'not allowed to change active state' using errcode = '42501';
  end if;
  if new.full_name is distinct from old.full_name and not private.has_permission('manage_users') then
    raise exception 'not allowed to change the name' using errcode = '42501';
  end if;
  if new.email is distinct from old.email
     and new.email is distinct from (select u.email from auth.users u where u.id = new.id) then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;
