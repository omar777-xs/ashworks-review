-- Public sign-up may be open in Supabase Auth. Make it harmless in the database:
-- an account someone creates for themselves starts inactive, and an inactive account reads and writes nothing.

-- Accounts added from the dashboard (confirmed on creation) or invited are active; self sign-ups are not.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, is_active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          new.email_confirmed_at is not null or new.invited_at is not null);
  return new;
end $$;

-- private.user_role() is null for an inactive account.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.user_role()) is not null);

drop policy teams_select on public.teams;
create policy teams_select on public.teams for select to authenticated
  using ((select private.user_role()) is not null);

drop policy team_members_select on public.team_members;
create policy team_members_select on public.team_members for select to authenticated
  using ((select private.user_role()) is not null);

drop policy review_phases_select on public.review_phases;
create policy review_phases_select on public.review_phases for select to authenticated
  using ((select private.user_role()) is not null);

drop policy attendance_insert on public.attendance;
create policy attendance_insert on public.attendance for insert to authenticated
  with check (
    (profile_id = (select auth.uid()) and approved_at is null and status in ('present', 'late')
      and (select private.user_role()) is not null)
    or (select private.has_permission('view_attendance')));
