-- Office network button: owners and admins save the office address with the
-- Wi-Fi button in the top bar. The office line's address changes now and then (it changed once
-- within minutes in testing), so the newest 3 addresses of each kind (IPv4 / IPv6) count as
-- the office and older ones are removed: an old address soon belongs to another customer.
-- The function returns the saved networks for the button's list. There is no remove control.

drop function if exists public.add_office_network();

create function public.add_office_network()
returns table (network text, added_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  ip inet := private.request_ip();
  net cidr;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('owner', 'admin') and p.is_active
  ) then
    raise exception 'only owners and admins can set the office network' using errcode = '42501';
  end if;
  if ip is null then
    raise exception 'no client address' using errcode = '22023';
  end if;
  net := network(set_masklen(ip, case when family(ip) = 6 then 64 else 32 end));

  -- clock_timestamp, not now(): several saves in one transaction (tests) must still be ordered.
  insert into public.office_networks as o (network, added_at) values (net, clock_timestamp())
    on conflict on constraint office_networks_pkey
    do update set added_at = clock_timestamp(), added_by = (select auth.uid());

  -- Keep the newest 3 of this kind.
  delete from public.office_networks o
  where family(o.network) = family(net)
    and o.network not in (
      select k.network from public.office_networks k
      where family(k.network) = family(net)
      order by k.added_at desc
      limit 3
    );

  return query
    select o.network::text, o.added_at
    from public.office_networks o
    order by o.added_at desc;
end $$;

revoke execute on function public.add_office_network() from public, anon;
grant execute on function public.add_office_network() to authenticated;

-- "if exists": an earlier draft of this file was run on the remote project by hand.
drop policy if exists "owners read office networks" on public.office_networks;
drop policy if exists "owners remove office networks" on public.office_networks;
drop policy if exists "staff read office networks" on public.office_networks;
create policy "staff read office networks" on public.office_networks
  for select to authenticated using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role in ('owner', 'admin') and p.is_active
    )
  );
