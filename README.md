# ASHWORKS

An internal workspace for a marketing agency: tasks on a Kanban board with review rounds, projects
and clients, attendance with office-network check-in, requests, notifications, and a points and
ranks system. About 15 staff use it daily, many on phones. Clients never sign in.

Arabic (right-to-left) is the default language; English is available.

## Stack

- **Next.js 16** (App Router, Turbopack, `src/proxy.ts` as the request proxy), **React 19**, TypeScript
- **Tailwind CSS v4**, shadcn components on `@base-ui/react`, `lucide-react` icons
- **next-intl 4**: `ar` (default) and `en`, all text in `messages/`
- **Supabase**: Postgres with row-level security on every table, Auth, Storage, Realtime,
  pg_cron, one Edge Function (`send-push`)
- **Vercel** hosting (functions pinned to Dublin, next to the database), **Sentry** for errors
- Tests: **pgTAP** (database rules), **Playwright** (browser), **Lighthouse CI** (speed and size budgets)

## Features

| Area               | What it does                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard          | Task counts for a day or a month, overdue work, on-time rate, six-week chart, workload, team ranking                                      |
| Tasks              | Kanban board (drag with mouse or a long press), list view, filters, task page with comments, delivered links, review history and story    |
| Review             | Approve or request changes with a cause (employee, client, new direction); points follow the cause                                        |
| Projects & clients | Projects with kind, scope and colour; a project page with monthly archive; client page with brief and file links                          |
| Attendance         | Check in and out only from the office network, approvals, late / absent / leave, per-person days, monthly CSV report, check-out reminders |
| Requests           | Client requests and team issues (convert to a task); staff requests: leave, raise, tools, anonymous complaints                            |
| Score & ranks      | Points from approved tasks by type and quality, deductions for lateness and absence, ranks                                                |
| Accounts           | Created by owners/admins, first sign-in password change, profile photos, two devices per account                                          |
| Notifications      | Written by database triggers; bell, page, Web Push; live refresh over Realtime                                                            |
| Settings           | Users and permissions, score rules and ranks, audit log, nightly backups list                                                             |

## Roles

- **owner**: everything, including sensitive projects, deductions and the audit log.
- **admin**: only the permissions an owner grants (`manage_users`, `manage_clients`,
  `manage_projects`, `manage_tasks`, `approve_tasks`, `view_attendance`, `manage_requests`).
- **employee**: their own projects and tasks, their own attendance and requests.

The database enforces every rule (RLS policies, triggers, security-definer functions in a `private`
schema). The UI only mirrors it. See [docs/architecture.md](docs/architecture.md).

## Run locally

Needs Node 22, Docker and the [Supabase CLI](https://supabase.com/docs/guides/cli).

```bash
npm install
supabase start            # local Postgres, Auth, Storage from supabase/migrations + seed.sql
supabase status -o env    # copy API_URL and ANON_KEY
cp .env.example .env.local
# NEXT_PUBLIC_SUPABASE_URL=<API_URL>, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<ANON_KEY>
npm run dev               # http://localhost:3000/ar
```

Demo accounts from `supabase/seed.sql` (password `Test-Only-Password-1`):
`owner@test.local`, `admin@test.local`, `limited@test.local`, `emp1@test.local`, `emp2@test.local`.

### Checks

```bash
npx prettier --check . && npm run lint && npx tsc --noEmit && npm run check:messages
npm run build
supabase test db          # pgTAP tests in supabase/tests
npx playwright test       # browser tests in e2e/ (against a running build)
```

CI (`ci/ci.yml`) runs all of these on every pull request, then Lighthouse as a phone on
slow 4G with budgets (performance ≥ 80, accessibility ≥ 90, JS ≤ 200 KB per page).

## Folder structure

```
src/
  app/[locale]/login/        sign-in page (browser sign-in, animated opening)
  app/[locale]/(app)/        everything behind sign-in, one folder per page
    tasks/ projects/ clients/ attendance/ requests/ settings/ profile/ ...
  components/                shared UI (layout shell, initials, glass, confirm button, ...)
  lib/                       access checks, Supabase clients, CSP, device keys, helpers
  i18n/                      locales and which messages reach the browser
  proxy.ts                   session refresh, sign-in redirect, CSP header, device cookie
messages/                    ar.json, en.json
supabase/
  migrations/                full schema, RLS policies, triggers, functions, cron jobs
  functions/send-push/       Edge Function that sends Web Push for new notifications
  tests/                     pgTAP tests, one file per rule set
  seed.sql                   fake demo data for local and CI databases
e2e/                         Playwright tests
scripts/                     message check, load test
ci/           CI, nightly encrypted backup, load test
docs/                        architecture, data model, backups
public/                      icons, manifest, service worker, sign-in still frames
```

## CI

The GitHub Actions workflows (checks and tests, nightly encrypted backup, load test) are in `ci/`. Move them to `.github/workflows/` to run them.

## Demo

A demo project with invented data: [supabase/demo/README.md](supabase/demo/README.md).

## Environment

See [.env.example](.env.example). Only public values reach the site; secrets live in GitHub Actions
and Supabase (names listed there).
