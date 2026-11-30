-- First sign-in and profile photos.
-- 1. A new account, or one given a temporary password, must choose its own password before using
--    the site: profiles.must_change_password, set by create_account / set_temp_password and cleared
--    by change_my_password. Only those functions may change it.
-- 2. Profile photos like WhatsApp: a public "avatars" bucket, one folder per person. The file name
--    is random, so a photo's address cannot be guessed, and nobody can list the bucket. Each person
--    uploads, replaces and removes only their own; profiles.avatar_url holds the path in the bucket.

alter table public.profiles
  add column must_change_password boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Guard: names (migration self_name), the password flag and the photo path.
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
  if new.must_change_password is distinct from old.must_change_password
     and coalesce(current_setting('ashworks.password_flow', true), '') <> 'on' then
    raise exception 'not allowed to change the password flag' using errcode = '42501';
  end if;
  if new.avatar_url is distinct from old.avatar_url then
    -- Your own photo, or an owner / manage_users admin removing someone's.
    if new.id <> auth.uid()
       and not (new.avatar_url is null and private.has_permission('manage_users')) then
      raise exception 'not allowed to change the photo' using errcode = '42501';
    end if;
    if new.avatar_url is not null
       and new.avatar_url !~ ('^' || new.id::text || '/[A-Za-z0-9-]{8,64}\.(webp|jpg)$') then
      raise exception 'invalid_photo';
    end if;
  end if;
  if new.email is distinct from old.email
     and new.email is distinct from (select u.email from auth.users u where u.id = new.id) then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------
-- create_account (as in migration self_name) now marks the new account.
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
  if length(p_password) < 8 or length(p_password) > 72 then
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
  if length(p_new) < 8 or length(p_new) > 72 then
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

-- ---------------------------------------------------------------------------------------------
-- Photos: public bucket (random names), 300 KB WebP or JPEG at most; the browser resizes before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 307200, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Active staff only, and only inside their own folder "<their id>/".
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.user_role()) is not null);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
