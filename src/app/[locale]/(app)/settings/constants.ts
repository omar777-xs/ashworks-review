export const ROLES = ["owner", "admin", "employee"] as const;
export const PERMISSIONS = [
  "manage_users",
  "manage_clients",
  "manage_projects",
  "manage_tasks",
  "approve_tasks",
  "view_attendance",
  "manage_requests",
] as const;

/** The numbers owners can change on the points page (keys of public.score_rules). */
export const SCORE_RULES = [
  "quality_1",
  "quality_2",
  "quality_3plus",
  "late_1_2",
  "late_3plus",
  "att_late",
  "att_absent",
  "att_absent_excused",
  "att_leave",
] as const;
