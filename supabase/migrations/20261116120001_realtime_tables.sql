-- Live pages: any change shows at once on an open page. The app listens to
-- these tables over Supabase Realtime and refreshes the page it is showing
-- (components/layout/live-unread.tsx). Realtime applies RLS, so a person is only told about rows
-- they may read (deletes carry only the primary key). tasks, attendance and notifications were
-- already published (migration triggers_realtime). client_private stays out: nobody needs it live.
alter publication supabase_realtime add table
  public.task_assignees,
  public.task_comments,
  public.task_reviews,
  public.projects,
  public.project_members,
  public.deliverables,
  public.clients,
  public.client_assets,
  public.requests,
  public.deductions,
  public.announcements,
  public.teams,
  public.team_members,
  public.profiles,
  public.score_events;
