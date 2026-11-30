-- Changing your own password now needs the current one.
drop function public.change_my_password(text);

create function public.change_my_password(p_old text, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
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
end $$;

revoke execute on function public.change_my_password(text, text) from public, anon;
grant execute on function public.change_my_password(text, text) to authenticated;
