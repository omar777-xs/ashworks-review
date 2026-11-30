import { cairoDate } from "../attendance/constants";
import { addDays } from "../tasks/constants";

type Done = { due_date: string | null; completed_at: string | null };

/** On time = closed (Cairo date) on or before its due date. Tasks with no due date are left out. */
export function onTimeStats(rows: Done[]) {
  const dated = rows.filter((r) => r.due_date && r.completed_at);
  const onTime = dated.filter(
    (r) => cairoDate(r.completed_at!) <= r.due_date!,
  ).length;
  return { onTime, dated: dated.length };
}

/** Tasks finished in each 7-day block of a month (1–7, 8–14, …, 29–end). */
export function monthWeeks(rows: Done[], month: string) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const values = Array<number>(Math.ceil(days / 7)).fill(0);
  for (const r of rows) {
    if (!r.completed_at) continue;
    const d = cairoDate(r.completed_at);
    if (d.startsWith(month)) values[Math.floor((Number(d.slice(8)) - 1) / 7)]++;
  }
  const labels = values.map(
    (_, i) => `${i * 7 + 1}–${Math.min(i * 7 + 7, days)}`,
  );
  return { values, labels };
}

/** Tasks finished in each of the `n` weeks (7-day blocks) ending with `lastDay`, oldest first (Cairo dates). */
export function lastWeeks(
  rows: { completed_at: string | null }[],
  lastDay: string,
  n = 6,
) {
  const first = addDays(lastDay, -(n * 7 - 1));
  const values = Array<number>(n).fill(0);
  for (const r of rows) {
    if (!r.completed_at) continue;
    const d = cairoDate(r.completed_at);
    if (d < first || d > lastDay) continue;
    const days =
      (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / 864e5;
    values[Math.floor(days / 7)]++;
  }
  const starts = values.map((_, i) => addDays(first, i * 7));
  return { values, starts, first };
}
