# Architecture

## Request flow

1. `src/proxy.ts` runs on every page request: it applies the locale, refreshes the Supabase session
   cookie, sends signed-out visitors to `/<locale>/login`, gives each browser a random device cookie
   and adds the Content-Security-Policy header (report-only for now, `src/lib/csp.ts`).
2. `src/app/[locale]/(app)/layout.tsx` calls `getAccess()` (`src/lib/access.ts`), cached per
   request: the profile (role, active, must-change-password) and, in parallel, the device claim.
   Inactive accounts and a third device are signed out.
3. Pages are server components. They read with explicit columns, a limit on every list, and
   independent queries in `Promise.all`. Every page has a `loading.tsx` skeleton.
4. Writes are server actions (`actions.ts` next to each page). Each action checks the permission
   itself; the database checks it again. Writes that must carry the person's own IP address
   (check-in, check-out, saving the office network) go straight from the browser to Supabase
   (`src/lib/browser-write.ts`), because the database reads the address from the request header.

## Security model

- Row-level security on every public table; `anon` has no access.
- Helper functions live in a `private` schema as `security definer` (`is_owner()`,
  `has_permission()`, `can_see_project()`, `can_view_task()`, `can_comment()`, ...), not executable
  by `anon`. Policies use `(select auth.uid())`.
- Triggers guard what policies cannot: attendance times are set by the server, only approvers
  approve, only owners change roles or project colours, notifications are written only by triggers.
- Account functions (`create_account`, `set_temp_password`, `change_my_password`,
  `change_my_email`) enforce the password rule (10–72 characters, a letter and a digit) and rate
  limits. Public sign-up is off.
- Every stored web address must be http(s) (check constraints).
- Two devices per account: `claim_device()` stores a SHA-256 of the browser key in
  `user_devices`; a third browser is refused and its owner gets a notification.
- CI runs `npm audit` and Semgrep; GitHub Actions are pinned to commit SHAs.

## Data model (main tables)

| Table                                                                           | Holds                                                                         |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `profiles`                                                                      | name, email, role, active, photo path, must-change-password                   |
| `admin_permissions`                                                             | the permissions an owner granted to an admin                                  |
| `clients`, `client_private`, `client_assets`                                    | client brief and links; contact and notes (staff only); previous work         |
| `projects`, `project_members`, `deliverables`                                   | projects with kind, scope, colour, sensitive flag; deliverables               |
| `tasks`, `task_assignees`, `task_types`                                         | tasks, people on them, type and points                                        |
| `task_reviews`, `task_status_log`, `task_events`, `task_links`, `task_comments` | review rounds, status history, changes, delivered links, comments             |
| `attendance`, `office_networks`, `deductions`                                   | days, office addresses, money deductions (owners)                             |
| `requests`                                                                      | client requests, team issues, staff requests (leave, raise, tools, complaint) |
| `score_events`, `score_rules`, `rank_levels`                                    | points ledger (triggers only), rules, ranks                                   |
| `notifications`, `push_subscriptions`                                           | in-app notifications and Web Push endpoints                                   |
| `announcements`, `teams`, `team_members`                                        | announcements, teams and leaders                                              |
| `audit_log`                                                                     | sensitive changes, owners only                                                |
| `user_devices`, `backup_runs`                                                   | device keys, nightly backup records                                           |

More detail: [data-model.md](data-model.md).

## Score and ranks

- A task's points = its type's points × a quality factor (1.00, 0.90, 0.75, 0.60 for 0, 1, 2,
  3+ revision rounds caused by the employee), split equally between the assignees, given when the
  task is approved.
- Late delivery deducts 1 point (1–2 days) or 2 (3+ days), also split.
- Attendance: late −1, absent −5, absent with excuse −3, leave 0.
- The rank follows the highest total ever reached. Owners edit types, rules and ranks in Settings.
- `score_events` is written only by triggers and recalculated when a task or day changes.

## Notifications

Written by database triggers only: task assigned, sent to review, approved or changes requested,
comment, overdue (hourly cron from 09:00 Cairo), deduction, absence, staff requests, announcements,
device refused, check-out reminders (18:00 and 19:00 Cairo). A trigger calls the `send-push` Edge
Function for people with Web Push on. The browser opens one Realtime channel after the first
interaction and refreshes the page when a published table changes.

## Scheduled jobs (pg_cron, in migrations)

| Job                    | When      | Does                                           |
| ---------------------- | --------- | ---------------------------------------------- |
| `notify-overdue-tasks` | hourly    | overdue notifications from 09:00 Cairo         |
| `remind-checkout`      | hourly    | check-out reminders from 18:00 and 19:00 Cairo |
| `repeat-tasks`         | 03:00 UTC | copies weekly / monthly recurring tasks        |
| `trim-cron-history`    | daily     | keeps 7 days of cron logs                      |

The business day is Africa/Cairo throughout (`src/app/[locale]/(app)/attendance/constants.ts`).

## Front end

- Two themes (dark chrome, light silver), tokens in `src/app/globals.css`, a cookie per person.
- Few client components: forms, the board (pointer-event dragging, `tasks/use-card-drag.ts`), the
  sidebar shell, the bell. Weak devices get a `data-lite` attribute that turns off blur and heavy
  effects.
- The sign-in page has a WebGL burn-in opening drawn in a worker and an optional moving chrome
  shader; both fall back to CSS.
- Sentry loads only in production and only when the page is idle.

## Operations

- **Backups:** a GitHub Action dumps the database every night, encrypts it (AES-256) and keeps it
  90 days; owners see the list in Settings → Backups. See [backups.md](backups.md).
- **Incidents:** see [../SECURITY.md](../SECURITY.md).
- **Load test:** `.github/workflows/load.yml` runs `scripts/load-test.mjs` against a local stack
  (never production).
