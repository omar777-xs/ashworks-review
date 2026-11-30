-- A shared device gets the notifications of everyone who turned them on there,
-- not only of the last person. One row per device and person instead of one per device.

alter table public.push_subscriptions drop constraint push_subscriptions_endpoint_key;
alter table public.push_subscriptions
  add constraint push_subscriptions_endpoint_profile_key unique (endpoint, profile_id);

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.user_role() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth)
  on conflict on constraint push_subscriptions_endpoint_profile_key
  do update set p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
