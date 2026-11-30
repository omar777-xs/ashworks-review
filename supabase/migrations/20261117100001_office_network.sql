-- Office network for check-in. A person's own check-in counts only from the
-- office internet; the page still opens anywhere, and check-out works from anywhere. Owners and
-- admins with view_attendance check in from anywhere and still record days for others.
-- The office is recognised by its public address. The line's address can change (router restart),
-- so an owner saves the current one from the office ("This is the office network").
-- The address is read here, in the database, from the Cloudflare header of the browser's own
-- request (the app sends check-in and "save this network" straight from the browser), so a
-- client cannot fake it. While no network is saved, check-in works from anywhere.

create table public.office_networks (
  network cidr primary key,
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  added_at timestamptz not null default now()
);
create index office_networks_added_by_idx on public.office_networks (added_by);
alter table public.office_networks enable row level security;
revoke all on public.office_networks from anon;
create policy "owners read office networks" on public.office_networks
  for select to authenticated using ((select private.is_owner()));
create policy "owners remove office networks" on public.office_networks
  for delete to authenticated using ((select private.is_owner()));
-- No insert or update policy: networks are added only by public.add_office_network().

-- The address of the person making this API request (null outside an API request).
create function private.request_ip() returns inet
language sql stable set search_path = '' as $$
  select nullif(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    ''
  )::inet
$$;

-- True when no office network is saved yet, or the request comes from a saved one.
create function private.from_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.office_networks)
    or exists (
      select 1 from public.office_networks
      where private.request_ip() <<= network
    )
$$;

-- Owner, from the office: save the network this request comes from. IPv4 is saved as the one
-- address; IPv6 as its /64, the part that stays the same for every device on the router.
create function public.add_office_network() returns text
language plpgsql security definer set search_path = '' as $$
declare
  ip inet := private.request_ip();
  net cidr;
begin
  if not private.is_owner() then
    raise exception 'only owners can set the office network' using errcode = '42501';
  end if;
  if ip is null then
    raise exception 'no client address' using errcode = '22023';
  end if;
  net := network(set_masklen(ip, case when family(ip) = 6 then 64 else 32 end));
  insert into public.office_networks (network) values (net) on conflict do nothing;
  return net::text;
end $$;

revoke execute on function private.request_ip(), private.from_office() from public, anon;
grant execute on function private.request_ip(), private.from_office() to authenticated;
revoke execute on function public.add_office_network() from public, anon;
grant execute on function public.add_office_network() to authenticated;

-- Attendance guard: same rules as before, plus the office check on a non-approver's check-in.
create or replace function private.guard_attendance_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('app.leave_sync', true) = 'on' then
    return new;
  end if;
  if not (select private.has_permission('view_attendance')) then
    if not private.from_office() then
      raise exception 'not_office' using errcode = '42501';
    end if;
    new.work_date := (now() at time zone 'Africa/Cairo')::date;
    new.check_in := now();
    new.check_out := null;
    new.status := 'present';
    new.note := null;
    new.excused := false;
  end if;
  return new;
end $$;
