import {
  cairoInstant,
  isDate,
  isMonth,
  monthRange,
} from "../attendance/constants";
import { addDays } from "../tasks/constants";

/** The dashboard shows one Cairo day (default: today) or one month. */
export type Period = {
  mode: "day" | "month";
  key: string; // YYYY-MM-DD or YYYY-MM
  from: string; // first day, inclusive
  to: string; // day after the last one
  fromAt: string; // the same two days as instants (Cairo midnight)
  toAt: string;
  live: boolean; // contains today
  prev: string;
  next: string;
};

const shiftMonth = (m: string, d: number) => {
  const [y, mo] = m.split("-").map(Number);
  const n = new Date(Date.UTC(y, mo - 1 + d, 1));
  return `${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}`;
};

export function periodOf(
  sp: { day?: string; month?: string },
  today: string,
): Period {
  const month = isMonth(sp.month) ? sp.month : null;
  const day = sp.day && isDate(sp.day) ? sp.day : today;
  const range = month ? monthRange(month) : { from: day, to: addDays(day, 1) };
  return {
    mode: month ? "month" : "day",
    key: month ?? day,
    ...range,
    fromAt: cairoInstant(range.from, "00:00"),
    toAt: cairoInstant(range.to, "00:00"),
    live: range.from <= today && today < range.to,
    prev: month
      ? `/?month=${shiftMonth(month, -1)}`
      : `/?day=${addDays(day, -1)}`,
    next: month
      ? `/?month=${shiftMonth(month, 1)}`
      : `/?day=${addDays(day, 1)}`,
  };
}
