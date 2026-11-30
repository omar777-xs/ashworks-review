-- Forgotten password, for now: an owner sets a temporary password for someone and sends it to them.
-- (A reset link by email comes later, once real staff emails are linked to the sign-in emails.)
-- The person can change it from My profile right away: the 7-day limit is cleared, and every open
-- session of theirs is ended. Errors use the same codes as create_account (src/lib/account.ts).

create function public.set_temp_password(p_profile uuid, p_password text)
returns void
language plpgsql security definer set search_path = '' as $$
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
  delete from auth.refresh_tokens where user_id = p_profile::text;
  delete from auth.sessions where user_id = p_profile;
end $$;

revoke execute on function public.set_temp_password(uuid, text) from public, anon;
grant execute on function public.set_temp_password(uuid, text) to authenticated;
