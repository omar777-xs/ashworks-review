export const STATUSES = ["present", "late", "absent", "leave"] as const;
export type AttendanceStatus = (typeof STATUSES)[number];

const TZ = "Africa/Cairo";
/** Today's date in Cairo as YYYY-MM-DD (the database default is UTC, which is off by 2 hours at night). */
export const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: TZ });
/** Cairo calendar date (YYYY-MM-DD) of an instant. */
export const cairoDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
export const isMonth = (m: unknown): m is string =>
  typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const isDate = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
export const monthRange = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  const next =
    mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  return { from: `${m}-01`, to: `${next}-01` };
};
export const time = (iso: string | null, locale: string) =>
  iso
    ? new Date(iso).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: TZ,
      })
    : "—";

/** Cairo wall-clock date + time ("HH:MM") to an ISO instant, using Cairo's UTC offset for that date. */
export const cairoInstant = (date: string, hhmm: string) => {
  const probe = new Date(`${date}T12:00:00Z`);
  const part =
    new Intl.DateTimeFormat("en", { timeZone: TZ, timeZoneName: "longOffset" })
      .formatToParts(probe)
      .find((p) => p.type === "timeZoneName")?.value ?? "GMT+02:00";
  const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(part);
  const offset = m
    ? `${m[1]}${m[2].padStart(2, "0")}:${m[3] ?? "00"}`
    : "+02:00";
  return new Date(`${date}T${hhmm}:00${offset}`).toISOString();
};
export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
