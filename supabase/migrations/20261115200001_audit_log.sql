-- Audit log: who did what to accounts, permissions, deletions, deductions and the point rules.
-- Written only by triggers and security definer functions; read by owners only.
-- `subject` keeps the name or title as text, because the row it was about may be gone.

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references public.profiles (id) on delete set null default auth.uid(),
  action text not null,
  subject text,
  detail jsonb not null default '{}'
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_actor_idx on public.audit_log (actor);

alter table public.audit_log enable row level security;
create policy audit_log_select on public.audit_log for select to authenticated
  using ((select private.is_owner()));
-- No insert, update or delete policy: nobody can write or erase it through the API.
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;

create function private.audit(p_action text, p_subject text, p_detail jsonb default '{}')
returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor, action, subject, detail)
  values ((select auth.uid()), p_action, p_subject, coalesce(p_detail, '{}'));
$$;
revoke execute on function private.audit(text, text, jsonb) from public, anon, authenticated;

create function private.person_name(p uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(full_name, ''), email) from public.profiles where id = p
$$;
revoke execute on function private.person_name(uuid) from public, anon, authenticated;

-- Accounts: created from Settings, role, active and name changes.
create function private.audit_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Self sign-ups and scripts have no signed-in person; only changes made in the app are logged.
  if auth.uid() is null then
    return null;
  end if;
  if tg_op = 'INSERT' then
    perform private.audit('account_created', new.full_name,
      jsonb_build_object('email', new.email, 'role', new.role));
    return null;
  end if;
  if new.role is distinct from old.role then
    perform private.audit('role_changed', new.full_name,
      jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  if new.is_active is distinct from old.is_active then
    perform private.audit(case when new.is_active then 'account_activated'
                               else 'account_deactivated' end, new.full_name);
  end if;
  if new.full_name is distinct from old.full_name then
    perform private.audit('account_renamed', new.full_name,
      jsonb_build_object('from', old.full_name));
  end if;
  return null;
end $$;
create trigger profiles_audit after insert or update of role, is_active, full_name
  on public.profiles for each row execute function private.audit_profiles();

create function private.audit_permissions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.audit('permission_granted', private.person_name(new.profile_id),
      jsonb_build_object('permission', new.permission));
  -- pg_trigger_depth() = 1: removed directly, not as part of deleting the person.
  elsif pg_trigger_depth() = 1 then
    perform private.audit('permission_revoked', private.person_name(old.profile_id),
      jsonb_build_object('permission', old.permission));
  end if;
  return null;
end $$;
create trigger admin_permissions_audit after insert or delete on public.admin_permissions
  for each row execute function private.audit_permissions();

-- Deletions. Rows removed along with a parent (a project's tasks) are not logged one by one.
create function private.audit_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 then
    -- clients and projects have a name, tasks and requests a title
    perform private.audit(tg_argv[0],
      coalesce(to_jsonb(old) ->> 'name', to_jsonb(old) ->> 'title'));
  end if;
  return null;
end $$;
create trigger clients_audit after delete on public.clients
  for each row execute function private.audit_delete('client_deleted');
create trigger projects_audit after delete on public.projects
  for each row execute function private.audit_delete('project_deleted');
create trigger tasks_audit after delete on public.tasks
  for each row execute function private.audit_delete('task_deleted');
create trigger requests_audit after delete on public.requests
  for each row execute function private.audit_delete('request_deleted');

create function private.audit_deductions() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d public.deductions := case when tg_op = 'INSERT' then new else old end;
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return null;
  end if;
  perform private.audit(
    case when tg_op = 'INSERT' then 'deduction_added' else 'deduction_deleted' end,
    private.person_name(d.profile_id),
    jsonb_build_object('amount', d.amount, 'date', d.work_date, 'reason', d.reason));
  return null;
end $$;
create trigger deductions_audit after insert or delete on public.deductions
  for each row execute function private.audit_deductions();

-- Points: rules, ranks and task types. Saving a form rewrites every row, so only real changes count.
create function private.audit_score() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'score_rules' then
    if new.value is distinct from old.value then
      perform private.audit('score_rule_changed', new.key,
        jsonb_build_object('from', old.value, 'to', new.value));
    end if;
  elsif tg_op = 'DELETE' then
    perform private.audit(tg_table_name || '_deleted', old.name_ar,
      jsonb_build_object('en', old.name_en));
  elsif tg_op = 'INSERT' then
    perform private.audit(tg_table_name || '_added', new.name_ar,
      jsonb_build_object('en', new.name_en));
  elsif to_jsonb(new) - 'updated_at' is distinct from to_jsonb(old) - 'updated_at' then
    perform private.audit(tg_table_name || '_changed', new.name_ar,
      jsonb_build_object('en', new.name_en));
  end if;
  return null;
end $$;
create trigger score_rules_audit after update on public.score_rules
  for each row execute function private.audit_score();
create trigger rank_levels_audit after insert or update or delete on public.rank_levels
  for each row execute function private.audit_score();
create trigger task_types_audit after insert or update or delete on public.task_types
  for each row execute function private.audit_score();

revoke execute on function private.audit_profiles(), private.audit_permissions(),
  private.audit_delete(), private.audit_deductions(), private.audit_score()
  from public, anon, authenticated;

-- A temporary password set by an owner is logged too (same function as before, plus the log line).
create or replace function public.set_temp_password(p_profile uuid, p_password text)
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
  perform private.audit('temp_password', private.person_name(p_profile));
end $$;
