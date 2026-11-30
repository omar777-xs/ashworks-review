-- Push notifications: every in-app notification also reaches the person's
-- phone or laptop when the site is closed. Each device that turned them on (My profile) keeps one
-- subscription here; a new notification row calls the Edge Function `send-push`, which sends it.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_profile_id_idx on public.push_subscriptions (profile_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
-- People read their own devices; they are written only through the two functions below.
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (profile_id = (select auth.uid()));

-- Turn notifications on for this device. A device belongs to the last person who turned them on
-- there (a shared phone or laptop never gets someone else's notifications).
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.user_role() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth);
end $$;

-- Turn them off for this device (only the person's own).
create function public.remove_push_subscription(p_endpoint text)
returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions
  where endpoint = p_endpoint and profile_id = (select auth.uid());
$$;

revoke execute on function public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text) to authenticated;

-- A new notification for someone with a device turned on calls the Edge Function. The shared
-- secret lives in Vault (name 'push_hook_secret') and in the function's secrets; without it (a
-- local or test database) nothing is sent.
create function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  hook_secret text := (select s.decrypted_secret from vault.decrypted_secrets s
                       where s.name = 'push_hook_secret' limit 1);
begin
  if hook_secret is null
     or not exists (select 1 from public.push_subscriptions p where p.profile_id = new.profile_id) then
    return new;
  end if;
  perform net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', hook_secret),
    body := jsonb_build_object('notification_id', new.id),
    timeout_milliseconds := 5000
  );
  return new;
end $$;
create trigger notifications_push after insert on public.notifications
  for each row execute function private.push_notification();
revoke execute on function private.push_notification() from public, anon, authenticated;
