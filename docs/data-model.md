# ASHWORKS — Data model & permissions (DRAFT for review)

Status: v3. Migrations written and applied to the Supabase project (see supabase/migrations). Defaults taken (reviewable): score = Phase 2, admin permissions configurable, employees see own projects only, team leader = flag only.

## Roles

- **owner**: full control. Only role that sees sensitive projects and finance.
- **admin**: powers set per admin by an owner via `admin_permissions`. Configurable (default).
- **employee**: sees only own tasks and own projects.
- Team leader: powers undefined for now. Modeled as `team_members.is_leader` only; no extra access until defined.

## Tables (Phase 1)

| Table             | Key columns                                                                                                                                            | Notes                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| profiles          | id (= auth.users.id), full_name, email, role, avatar_url, is_active                                                                                    | created by trigger on signup                                                                                                                    |
| teams             | id, name                                                                                                                                               |                                                                                                                                                 |
| team_members      | team_id, profile_id, is_leader                                                                                                                         | PK (team_id, profile_id)                                                                                                                        |
| admin_permissions | profile_id, permission                                                                                                                                 | PK (profile_id, permission). Keys: manage_users, manage_clients, manage_projects, manage_tasks, approve_tasks, view_attendance, manage_requests |
| clients           | id, name, logo_url, contact_name, contact_phone, notes, created_by                                                                                     | owners/admins with manage_clients write                                                                                                         |
| projects          | id, client_id, name, status, is_sensitive, due_date, created_by                                                                                        | sensitive = owners only                                                                                                                         |
| project_members   | project_id, profile_id                                                                                                                                 | PK pair. Drives employee visibility                                                                                                             |
| tasks             | id, project_id, title, description, status, priority, due_date, position, review_round (0-10), review_phase (1-4), drive_url, created_by, completed_at | Kanban order by `position`. Employees cannot set `done` (needs `approve_tasks`)                                                                 |
| task_assignees    | task_id, profile_id                                                                                                                                    | a task can go to several people or a whole team                                                                                                 |
| review_phases     | phase (1-4), name_ar, name_en                                                                                                                          | owners rename the 4 phases                                                                                                                      |
| task_reviews      | id, task_id, round (1-10), phase (1-4), reviewer_id, decision (approved / changes_requested), comment, created_at                                      | one row per review round                                                                                                                        |
| attendance        | id, profile_id, work_date, check_in, check_out, note                                                                                                   | unique (profile_id, work_date)                                                                                                                  |
| requests          | id, kind (request / issue), title, body, status, created_by, assigned_to, project_id                                                                   |                                                                                                                                                 |
| notifications     | id, profile_id, type, title, body, link, read_at, created_at                                                                                           | Realtime. Has its own page + bell                                                                                                               |
| client_assets     | id, client_id, kind (brief / branding / previous_work), title, url_or_path, created_by                                                                 | files in Supabase Storage. Client page                                                                                                          |
| deliverables      | id, project_id, title, status (pending / in_progress / in_review / done), due_date, task_id (nullable)                                                 | Client page progress                                                                                                                            |

Calendar: no table. A view over `tasks.due_date` and `deliverables.due_date`.
Client page counters (complete / total tasks): computed by query, not stored.

Score / rank (auto, visible to all): Phase 2. Planned as a view over approved tasks and review rounds, no stored column.

Later (not modeled): Reports and analytics, Learning (onboarding), Handbook.

Finance: Phase 2. Not modeled here.

## Enums

- app_role: owner, admin, employee
- task_status: todo, in_progress, in_review, changes_requested, done
- request_kind: request, issue
- request_status: open, in_progress, resolved, rejected

## Indexes (created with the tables)

- tasks (assignee_id), (project_id, status), (status, position)
- task_reviews (task_id, round)
- projects (client_id), (is_sensitive)
- project_members (profile_id), (project_id)
- attendance (profile_id, work_date)
- requests (created_by), (assigned_to, status)
- notifications (profile_id, read_at, created_at desc)
- team_members (profile_id)
- client_assets (client_id, kind)
- deliverables (project_id, status), (due_date)
- Every column used inside an RLS policy is indexed.

## RLS matrix (R read, W write, - none)

| Table             | owner   | admin                              | employee                                                   |
| ----------------- | ------- | ---------------------------------- | ---------------------------------------------------------- |
| profiles          | R/W all | R all, W per manage_users          | R all, W own basics (role/active/email blocked by trigger) |
| admin_permissions | R/W     | R own                              | -                                                          |
| clients           | R/W     | R, W if manage_clients             | R only clients of own projects                             |
| projects          | R/W all | R/W non-sensitive (per permission) | R only own (project_members), never sensitive              |
| tasks             | R/W all | R/W non-sensitive (per permission) | R own assigned, W status on own                            |
| task_reviews      | R/W all | R/W if manage_tasks                | R on own tasks                                             |
| attendance        | R/W all | R if view_attendance               | R/W own                                                    |
| requests          | R/W all | R/W if manage_requests             | R/W own                                                    |
| notifications     | R/W all | R/W own                            | R/W own                                                    |
| client_assets     | R/W all | R/W if manage_clients              | R only for clients of own projects                         |
| deliverables      | R/W all | R/W non-sensitive (per permission) | R on own projects                                          |

## Performance rules baked in

- Indexes at table creation; `select` explicit columns only; pagination `range()`; wrap `auth.uid()` as `(select auth.uid())` in policies.
