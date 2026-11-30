-- Stronger passwords. Supabase's leaked-password check needs the paid plan, so
-- every password set through the account functions must now be 10 to 72 characters with at least
-- one letter and one digit. Passwords already in use keep working; the rule applies the next time
-- a password is set (new account, temporary password, or a person changing their own).

create or replace function private.strong_password(p text) returns boolean
language sql
immutable
set search_path to ''
as $$
  select p is not null
     and length(p) between 10 and 72
     and p ~ '[A-Za-z]'
     and p ~ '[0-9]'
$$;
revoke all on function private.strong_password(text) from public, anon;
grant execute on function private.strong_password(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- create_account, set_temp_password and change_my_password as in migration first_login_avatars,
-- with the stronger rule.
create or replace function public.create_account(
  p_email text, p_password text, p_full_name text, p_role public.app_role)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_email text := lower(trim(p_email));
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
  if not private.strong_password(p_password) then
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

  perform set_config('ashworks.password_flow', 'on', true);
  update public.profiles set must_change_password = true where id = new_id;
  perform set_config('ashworks.password_flow', '', true);

  return new_id;
end $$;

-- set_temp_password (migration owner_password_reset): the person must choose a new one again.
create or replace function public.set_temp_password(p_profile uuid, p_password text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not private.is_owner() or p_profile = (select auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not private.strong_password(p_password) then
    raise exception 'weak_password';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
      updated_at = now()
  where id = p_profile;
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update private.account_changes set password_changed_at = null where profile_id = p_profile;
  perform set_config('ashworks.password_flow', 'on', true);
  update public.profiles set must_change_password = true where id = p_profile;
  perform set_config('ashworks.password_flow', '', true);
  delete from auth.refresh_tokens where user_id = p_profile::text;
  delete from auth.sessions where user_id = p_profile;
  perform private.audit('temp_password', private.person_name(p_profile));
end $$;

-- change_my_password (migration staff_accounts): choosing your own password clears the flag.
create or replace function public.change_my_password(p_old text, p_new text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or private.user_role() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u
                 where u.id = me and u.encrypted_password = extensions.crypt(p_old, u.encrypted_password)) then
    raise exception 'wrong_password';
  end if;
  if not private.strong_password(p_new) then
    raise exception 'weak_password';
  end if;
  if p_new = p_old then
    raise exception 'same_password';
  end if;
  if exists (select 1 from private.account_changes c
             where c.profile_id = me and c.password_changed_at > now() - interval '7 days') then
    raise exception 'too_soon';
  end if;

  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now()
    where id = me;
  insert into private.account_changes (profile_id, password_changed_at) values (me, now())
    on conflict (profile_id) do update set password_changed_at = now();
  perform set_config('ashworks.password_flow', 'on', true);
  update public.profiles set must_change_password = false where id = me;
  perform set_config('ashworks.password_flow', '', true);
end $$;
