-- Everyone sets their own name: an account can be created without a name (it
-- shows the part of the email before @ until the person writes theirs on My profile), and each
-- person changes their own name at any time. Owners and admins with manage_users can still correct
-- anyone's name from Settings.

create or replace function private.guard_profile_update() returns trigger
language plpgsql
security definer
set search_path to ''
as $$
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
  if new.full_name is distinct from old.full_name then
    if new.id <> auth.uid() and not private.has_permission('manage_users') then
      raise exception 'not allowed to change the name' using errcode = '42501';
    end if;
    new.full_name := trim(new.full_name);
    if new.full_name = '' or length(new.full_name) > 80 then
      raise exception 'invalid_name';
    end if;
  end if;
  if new.email is distinct from old.email
     and new.email is distinct from (select u.email from auth.users u where u.id = new.id) then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.create_account(
  p_email text, p_password text, p_full_name text, p_role public.app_role)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_email text := lower(trim(p_email));
  -- No name given: the part of the email before @ until the person writes their own.
  v_name text := coalesce(nullif(trim(p_full_name), ''), split_part(lower(trim(p_email)), '@', 1));
  new_id uuid := gen_random_uuid();
begin
  if not private.has_permission('manage_users')
     or (p_role = 'owner' and not private.is_owner()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email';
  end if;
  if length(p_password) < 8 or length(p_password) > 72 then
    raise exception 'weak_password';
  end if;
  if v_name = '' or length(v_name) > 80 then
    raise exception 'invalid_name';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'email_taken';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (
    '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', p_role),
    jsonb_build_object('full_name', v_name), now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
  values (gen_random_uuid(), new_id, new_id::text, 'email',
          jsonb_build_object('sub', new_id::text, 'email', v_email, 'email_verified', true), now(), now(), null);

  return new_id;
end $$;
