export const STATUSES = [
  "todo",
  "in_progress",
  "in_review",
  "changes_requested",
  "done",
] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;
/** How often a task makes its next copy (a database job does it; see migration task_repeat). */
export const REPEATS = ["weekly", "monthly"] as const;
export type TaskStatus = (typeof STATUSES)[number];
export type TaskPriority = (typeof PRIORITIES)[number];
/** Who caused a revision round. Only "employee" rounds lower the task's points. */
export const CAUSES = ["employee", "client", "new_direction"] as const;

export const DUE = ["overdue", "today", "week", "none"] as const;

/** Task page filters, read from the link. */
export type TaskFilters = {
  project?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  person?: string;
  due?: (typeof DUE)[number];
  /** YYYY-MM: tasks created that month (Cairo). */
  month?: string;
  q: string;
  view: "board" | "list";
};

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Who can drag a card from one column to another (the database enforces the same rules). */
export function canMove(
  from: TaskStatus,
  to: TaskStatus,
  manage: boolean,
  approve: boolean,
) {
  if (from === to) return false;
  if ((from === "done" || to === "done") && !approve) return false;
  if (to === "changes_requested" && !manage) return false;
  return true;
}

/** YYYY-MM-DD plus n days. */
export const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5)
    .toISOString()
    .slice(0, 10);

/** ISO instant n days before now. */
export const daysAgo = (n: number) =>
  new Date(Date.now() - n * 864e5).toISOString();
