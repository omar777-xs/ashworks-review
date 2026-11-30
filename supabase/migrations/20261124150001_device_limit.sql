-- Two devices per account, for everyone, owners included. A "device" is one
-- browser: the proxy gives each browser a random key in a cookie, and every signed-in page claims
-- it here. A third browser is refused: the site signs it out and the account's own person gets a
-- red notification. A device is freed by the person (My profile) or by an owner (Settings).

create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- sha256 of the browser's key: the key itself is never stored.
  key_hash text not null check (char_length(key_hash) = 64),
  label text not null default '' check (char_length(label) <= 120),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (profile_id, key_hash)
);
alter table public.user_devices enable row level security;
revoke all on public.user_devices from anon;
create policy user_devices_select on public.user_devices for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_owner()));
create policy user_devices_delete on public.user_devices for delete to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_owner()));
-- No insert or update policy: devices are written only by public.claim_device().

-- How many browsers an account may use. The CI seed raises it, because the browser tests sign
-- the same test people in from many fresh browsers.
create function private.device_limit() returns int
language sql stable set search_path = '' as $$ select 2 $$;

-- The signed-in person claims this browser. True when it is (or now becomes) one of their
-- devices; false when they already have the limit: then they are told, in red.
create function public.claim_device(p_key text, p_label text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  h text;
begin
  if uid is null or p_key is null or char_length(p_key) not between 20 and 100 then
    return false;
  end if;
  h := encode(extensions.digest(p_key, 'sha256'), 'hex');

  update public.user_devices set last_seen_at = now()
  where profile_id = uid and key_hash = h and last_seen_at < now() - interval '1 hour';
  if exists (select 1 from public.user_devices where profile_id = uid and key_hash = h) then
    return true;
  end if;

  -- One claim at a time per person, so two new browsers at once cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from public.user_devices where profile_id = uid) < private.device_limit() then
    insert into public.user_devices (profile_id, key_hash, label)
    values (uid, h, left(coalesce(p_label, ''), 120))
    on conflict (profile_id, key_hash) do nothing;
    return true;
  end if;

  insert into public.notifications (profile_id, type, title, body, link)
  values (uid, 'device_blocked', 'device_blocked', left(coalesce(p_label, ''), 120), '/profile#devices');
  return false;
end $$;

revoke execute on function public.claim_device(text, text) from public, anon;
grant execute on function public.claim_device(text, text) to authenticated;
revoke execute on function private.device_limit() from public, anon;
grant execute on function private.device_limit() to authenticated;
