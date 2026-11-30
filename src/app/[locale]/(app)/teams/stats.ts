import { cairoDate } from "../attendance/constants";
import type { TaskStatus } from "../tasks/constants";

export type WorkRow = {
  profile_id: string;
  tasks: {
    status: TaskStatus;
    due_date: string | null;
    completed_at: string | null;
  } | null;
};

export type PersonStats = {
  active: number; // open tasks right now
  delivered: number; // done in the window the rows were loaded for
  onTime: number; // of the delivered ones with a due date, closed on or before it (Cairo date)
  dated: number;
};

const empty = (): PersonStats => ({
  active: 0,
  delivered: 0,
  onTime: 0,
  dated: 0,
});

/** Per-person task numbers from assignee rows (open tasks plus tasks done in the last 30 days). */
export function statsByPerson(rows: WorkRow[]) {
  const map = new Map<string, PersonStats>();
  for (const { profile_id, tasks: t } of rows) {
    if (!t) continue;
    const s = map.get(profile_id) ?? empty();
    if (t.status !== "done") s.active++;
    else {
      s.delivered++;
      if (t.due_date && t.completed_at) {
        s.dated++;
        if (cairoDate(t.completed_at) <= t.due_date) s.onTime++;
      }
    }
    map.set(profile_id, s);
  }
  return (id: string) => map.get(id) ?? empty();
}

/** "83%" or "—" when there is nothing to measure yet. */
export const percent = (s: PersonStats) =>
  s.dated ? `${Math.round((s.onTime / s.dated) * 100)}%` : "—";
