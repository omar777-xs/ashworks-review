-- Staff accounts from the app, without a secret key:
--   * owners, and admins with manage_users, create accounts (admins: employee or admin only);
--   * each person changes their own sign-in email (once every 14 days) and password (once every 7 days);
--   * names are set by whoever manages users, not by the person.

-- When each person last changed their email / password. Private schema: not reachable through the API.
create table private.account_changes (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  email_changed_at timestamptz,
  password_changed_at timestamptz
);
alter table private.account_changes enable row level security; -- no policies: only the functions below touch it

-- New users get the role chosen by whoever created them (app metadata cannot be set by a self sign-up).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          coalesce((new.raw_app_meta_data ->> 'role')::public.app_role, 'employee'),
          new.email_confirmed_at is not null or new.invited_at is not null);
  return new;
end $$;

-- Names are managed by owners / manage_users; an email may change only to match the sign-in email.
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
  if new.email is distinct from old.email and not private.has_permission('manage_users')
     and new.email is distinct from (select u.email from auth.users u where u.id = new.id) then
    raise exception 'not allowed to change email' using errcode = '42501';
  end if;
  return new;
end $$;

-- Errors are raised with short codes the app turns into messages:
-- forbidden, invalid_email, weak_password, invalid_name, email_taken, too_soon.

create function public.create_account(p_email text, p_password text, p_full_name text, p_role public.app_role)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_name text := trim(p_full_name);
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

create function public.change_my_email(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_email text := lower(trim(p_email));
begin
  if me is null or private.user_role() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email';
  end if;
  if exists (select 1 from private.account_changes c
             where c.profile_id = me and c.email_changed_at > now() - interval '14 days') then
    raise exception 'too_soon';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> me) then
    raise exception 'email_taken';
  end if;

  update auth.users set email = v_email, updated_at = now() where id = me;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
    where user_id = me and provider = 'email';
  update public.profiles set email = v_email where id = me;
  insert into private.account_changes (profile_id, email_changed_at) values (me, now())
    on conflict (profile_id) do update set email_changed_at = now();
end $$;

create function public.change_my_password(p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or private.user_role() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if length(p_password) < 8 or length(p_password) > 72 then
    raise exception 'weak_password';
  end if;
  if exists (select 1 from private.account_changes c
             where c.profile_id = me and c.password_changed_at > now() - interval '7 days') then
    raise exception 'too_soon';
  end if;

  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
    where id = me;
  insert into private.account_changes (profile_id, password_changed_at) values (me, now())
    on conflict (profile_id) do update set password_changed_at = now();
end $$;

-- When the signed-in person may next change their email and password (null = now).
create function public.my_account_limits()
returns table (email_next timestamptz, password_next timestamptz)
language sql stable security definer set search_path = '' as $$
  select
    (select c.email_changed_at + interval '14 days' from private.account_changes c
      where c.profile_id = auth.uid() and c.email_changed_at > now() - interval '14 days'),
    (select c.password_changed_at + interval '7 days' from private.account_changes c
      where c.profile_id = auth.uid() and c.password_changed_at > now() - interval '7 days')
$$;

revoke execute on function public.create_account(text, text, text, public.app_role),
  public.change_my_email(text), public.change_my_password(text), public.my_account_limits()
  from public, anon;
grant execute on function public.create_account(text, text, text, public.app_role),
  public.change_my_email(text), public.change_my_password(text), public.my_account_limits()
  to authenticated;
