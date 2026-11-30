-- Attendance: approval by admins with view_attendance. Deductions: owner-only entry, visible to owners and the person.

alter table public.attendance
  add column approved_by uuid references public.profiles (id) on delete set null,
  add column approved_at timestamptz;
create index attendance_approved_by_idx on public.attendance (approved_by);

create table public.deductions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null default current_date,
  amount numeric(10, 2) not null check (amount > 0),
  reason text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index deductions_profile_date_idx on public.deductions (profile_id, work_date desc);
create index deductions_created_by_idx on public.deductions (created_by);
alter table public.deductions enable row level security;

create policy deductions_select on public.deductions for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_owner()));
create policy deductions_insert on public.deductions for insert to authenticated
  with check ((select private.is_owner()));
create policy deductions_update on public.deductions for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy deductions_delete on public.deductions for delete to authenticated
  using ((select private.is_owner()));

-- attendance policies: employee checks in for themselves (unapproved, present/late only);
-- owners and admins with view_attendance can record and approve for anyone.
drop policy attendance_insert on public.attendance;
drop policy attendance_update on public.attendance;
create policy attendance_insert on public.attendance for insert to authenticated
  with check (
    (profile_id = (select auth.uid()) and approved_at is null and status in ('present', 'late'))
    or (select private.has_permission('view_attendance')));
create policy attendance_update on public.attendance for update to authenticated
  using (profile_id = (select auth.uid()) or (select private.has_permission('view_attendance')))
  with check (profile_id = (select auth.uid()) or (select private.has_permission('view_attendance')));

create or replace function private.guard_attendance_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.profile_id <> old.profile_id or new.work_date <> old.work_date then
    raise exception 'cannot move an attendance row' using errcode = '42501';
  end if;
  if not (select private.has_permission('view_attendance')) and (
      new.status <> old.status or new.approved_at is distinct from old.approved_at
      or new.approved_by is distinct from old.approved_by) then
    raise exception 'only approvers can change status or approval' using errcode = '42501';
  end if;
  if new.approved_at is not null and old.approved_at is null then
    new.approved_by := (select auth.uid());
  elsif new.approved_at is null then
    new.approved_by := null;
  end if;
  return new;
end $$;
create trigger attendance_guard_update before update on public.attendance
  for each row execute function private.guard_attendance_update();

-- notifications: a deduction notifies the person; an absence notifies every owner
create or replace function private.notify_deduction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  values (new.profile_id, 'deduction', 'deduction', new.amount::text || coalesce(' — ' || new.reason, ''), '/attendance');
  return new;
end $$;
create trigger deductions_notify after insert on public.deductions
  for each row execute function private.notify_deduction();

create or replace function private.notify_absence() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'absent' then
    insert into public.notifications (profile_id, type, title, body, link)
    select p.id, 'absence', 'absence', (select full_name from public.profiles where id = new.profile_id) || ' · ' || new.work_date::text, '/attendance'
    from public.profiles p where p.role = 'owner' and p.is_active;
  end if;
  return new;
end $$;
create trigger attendance_notify_absence after insert on public.attendance
  for each row execute function private.notify_absence();

revoke execute on function private.guard_attendance_update(), private.notify_deduction(), private.notify_absence() from public, anon, authenticated;
