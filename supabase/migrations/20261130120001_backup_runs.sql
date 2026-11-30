-- Backups page: owners see each night's backup in Settings, with a link to
-- download it from GitHub. The nightly workflow (.github/workflows/backup.yml) writes one row here
-- after each run, through its own database connection; the site only reads, so it holds no
-- GitHub or database secret. The files themselves stay on GitHub (private, 90 days).

create table public.backup_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  ok boolean not null,
  -- The run's page on GitHub, where the file is downloaded (signed in to the agency's account).
  run_url text not null check (run_url ~ '^https://github\.com/\S+$' and char_length(run_url) <= 300),
  size_bytes bigint check (size_bytes >= 0)
);
create index backup_runs_ran_at_idx on public.backup_runs (ran_at desc);

alter table public.backup_runs enable row level security;
revoke all on public.backup_runs from anon;
create policy backup_runs_select on public.backup_runs for select to authenticated
  using ((select private.is_owner()));
-- No insert, update or delete policy: only the workflow (database owner role) writes rows.
