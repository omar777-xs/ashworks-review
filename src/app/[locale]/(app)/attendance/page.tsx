import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { avatarUrl } from "@/lib/avatar";
import { ok } from "@/lib/db";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import {
  addDeduction,
  approveDay,
  deleteDeduction,
  recordDay,
  setCheckOut,
} from "./actions";
import { OfficeButton } from "./office-buttons";
import { STATUSES, isMonth, monthRange, time, today } from "./constants";
import { UUID } from "../tasks/constants";
import { Link } from "@/i18n/navigation";

const card = "bg-card flex flex-col gap-3 rounded-2xl border p-5";
const sel = "border-input bg-transparent h-9 rounded-full border px-3 text-sm";
const field = "h-9 rounded-full px-3.5";
const th =
  "px-4 py-3 text-start text-[0.7rem] font-medium tracking-wider uppercase";
const td = "px-4 py-3";

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ month?: string; pending?: string; person?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Attendance"),
    getAccess(),
    searchParams,
  ]);
  if (!access) return null;
  const approver = can(access, "view_attendance");
  const owner = access.role === "owner";
  const month = isMonth(sp.month) ? sp.month : today().slice(0, 7);
  const { from, to } = monthRange(month);
  // ?pending=1 lists every day still waiting for approval, from any month (the number on the dashboard).
  const allPending = approver && sp.pending === "1";
  // ?person=<id>: an approver opens one person's days of the month (check-in, check-out, status).
  const person = approver && UUID.test(sp.person ?? "") ? sp.person! : null;

  const supabase = await createClient();
  const [att, ded, people, mineToday, waiting] = await Promise.all([
    supabase
      .from("attendance")
      .select(
        "id, profile_id, work_date, check_in, check_out, status, excused, approved_at",
      )
      .gte("work_date", from)
      .lt("work_date", to)
      .order("work_date", { ascending: false })
      .limit(800),
    supabase
      .from("deductions")
      .select("id, profile_id, work_date, amount, reason")
      .gte("work_date", from)
      .lt("work_date", to)
      .order("work_date", { ascending: false })
      .limit(300),
    approver
      ? supabase
          .from("profiles")
          .select("id, full_name, email, avatar_url")
          .eq("is_active", true)
          .order("full_name")
          .limit(200)
      : null,
    supabase
      .from("attendance")
      .select("check_in, check_out")
      .eq("profile_id", access.userId)
      .eq("work_date", today())
      .maybeSingle(),
    allPending
      ? supabase
          .from("attendance")
          .select(
            "id, profile_id, work_date, check_in, check_out, status, excused, approved_at",
          )
          .is("approved_at", null)
          .order("work_date")
          .limit(200)
      : null,
  ]);
  const rows = ok(att).data ?? [];
  const mine = ok(mineToday).data;
  const deductions = ok(ded).data ?? [];
  const names = new Map(
    (people ? (ok(people).data ?? []) : []).map((p) => [
      p.id,
      p.full_name || p.email || "—",
    ]),
  );
  const who = (id: string) =>
    id === access.userId ? access.name : (names.get(id) ?? "—");
  const photos = new Map(
    (people ? (ok(people).data ?? []) : []).map((p) => [
      p.id,
      avatarUrl(p.avatar_url),
    ]),
  );
  const photo = (id: string) =>
    id === access.userId ? access.avatar : (photos.get(id) ?? null);
  const pending = waiting
    ? (ok(waiting).data ?? [])
    : rows.filter((r) => !r.approved_at);
  const date = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      // the all-pending list can span years
      ...(allPending ? { year: "numeric" } : {}),
    });

  // The day table: the person an approver opened, otherwise your own month (RLS).
  const days = person ? rows.filter((r) => r.profile_id === person) : rows;
  const summary = new Map<string, Record<string, number>>();
  if (approver)
    for (const r of rows) {
      const s = summary.get(r.profile_id) ?? {};
      s[r.status] = (s[r.status] ?? 0) + 1;
      summary.set(r.profile_id, s);
    }
  const total = (id: string) =>
    deductions
      .filter((d) => d.profile_id === id)
      .reduce((n, d) => n + Number(d.amount), 0);
  const personSelect = (
    <select
      name="profile_id"
      required
      defaultValue=""
      aria-label={t("person")}
      className={sel}
    >
      <option value="" disabled>
        {t("person")}
      </option>
      {[...names].map(([id, n]) => (
        <option key={id} value={id}>
          {n}
        </option>
      ))}
    </select>
  );
  const statusSelect = (value: string) => (
    <select
      name="status"
      defaultValue={value}
      aria-label={t("status")}
      className={sel}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {t(`statuses.${s}`)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader title={t("title")} sub={approver ? t("sub") : t("mySub")}>
        {owner && (
          // A file download: a plain GET form, not client-side navigation.
          <form action={`/${locale}/attendance/report`} className="flex gap-2">
            <input type="hidden" name="month" value={month} />
            <select
              name="person"
              defaultValue=""
              aria-label={t("person")}
              className={sel}
            >
              <option value="">{t("report.everyone")}</option>
              {[...names].map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline" size="pill">
              <Download aria-hidden />
              {t("report.download")}
            </Button>
          </form>
        )}
        <form className="flex gap-2">
          {person && <input type="hidden" name="person" value={person} />}
          <Input
            type="month"
            name="month"
            defaultValue={month}
            dir="ltr"
            aria-label={t("month")}
            className={`${field} w-44`}
          />
          <Button type="submit" variant="outline" size="pill">
            {t("show")}
          </Button>
        </form>
      </PageHeader>

      <section className={`${card} flex-row flex-wrap items-center`}>
        <div className="me-auto text-sm">
          <p className="font-semibold">{t("today")}</p>
          <p className="text-muted-foreground tabular-nums">
            {mine
              ? `${t("in")} ${time(mine.check_in, locale)} · ${t("out")} ${time(mine.check_out, locale)}`
              : t("notCheckedIn")}
          </p>
        </div>
        {!mine && (
          <OfficeButton
            kind="in"
            userId={access.userId}
            day={today()}
            text={{
              label: t("checkIn"),
              notOffice: t("office.notOffice"),
              failed: t("office.failed"),
            }}
          />
        )}
        {mine?.check_in && !mine.check_out && (
          <OfficeButton
            kind="out"
            userId={access.userId}
            day={today()}
            text={{
              label: t("checkOut"),
              notOffice: t("office.notOffice"),
              failed: t("office.failed"),
            }}
          />
        )}
      </section>

      {approver && (
        <section className={card}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="me-auto font-semibold">
              {t("pending")} ({pending.length})
            </h2>
            <Segmented
              label={t("pending")}
              items={[
                {
                  key: "month",
                  href: `/attendance?month=${month}`,
                  label: t("pendingMonth"),
                  active: !allPending,
                },
                {
                  key: "all",
                  href: "/attendance?pending=1",
                  label: t("pendingAll"),
                  active: allPending,
                },
              ]}
            />
          </div>
          {pending.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("nonePending")}</p>
          ) : (
            <ul className="divide-y">
              {pending.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 py-3 text-sm">
                  <form
                    action={approveDay}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2"
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                      <Initials
                        name={who(r.profile_id)}
                        src={photo(r.profile_id)}
                        className="size-9 text-sm"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {who(r.profile_id)}
                        </span>
                        <span className="text-muted-foreground block text-xs tabular-nums">
                          {date(r.work_date)} · {time(r.check_in, locale)} →{" "}
                          {time(r.check_out, locale)}
                        </span>
                      </span>
                    </span>
                    {statusSelect(r.status)}
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        name="excused"
                        defaultChecked={r.excused}
                      />
                      {t("excused")}
                    </label>
                    <Button type="submit" variant="chrome" size="pill">
                      {t("approve")}
                    </Button>
                  </form>
                  {!r.check_out && (
                    <form
                      action={setCheckOut}
                      className="flex flex-wrap items-center gap-2 ps-12"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input
                        type="hidden"
                        name="work_date"
                        value={r.work_date}
                      />
                      <Input
                        type="time"
                        name="time"
                        required
                        dir="ltr"
                        className={`${field} w-32`}
                        aria-label={t("out")}
                      />
                      <Button type="submit" variant="outline" size="pill-sm">
                        {t("setCheckOut")}
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            action={recordDay}
            className="flex flex-wrap items-center gap-2 border-t pt-4"
          >
            {personSelect}
            <Input
              type="date"
              name="work_date"
              defaultValue={today()}
              dir="ltr"
              aria-label={t("date")}
              className={`${field} w-40`}
              required
            />
            {statusSelect("absent")}
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="excused" />
              {t("excused")}
            </label>
            <Button type="submit" variant="outline" size="pill">
              {t("record")}
            </Button>
          </form>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="me-auto font-semibold">
            {person
              ? t("personMonth", { name: who(person) })
              : approver
                ? t("monthSummary")
                : t("myMonth")}
          </h2>
          {person && (
            <Link
              href={`/attendance?month=${month}`}
              className="text-muted-foreground text-sm hover:underline"
            >
              {t("allPeople")}
            </Link>
          )}
        </div>
        {/* relative: keeps any hidden text inside the scroll box on phones */}
        <div className="bg-card relative overflow-x-auto rounded-2xl border">
          {approver && !person ? (
            <table className="stack-table w-full min-w-[36rem] text-sm">
              <thead className="text-muted-foreground border-b">
                <tr>
                  <th className={th}>{t("person")}</th>
                  {STATUSES.map((s) => (
                    <th key={s} className={th}>
                      {t(`statuses.${s}`)}
                    </th>
                  ))}
                  {owner && <th className={th}>{t("deductions")}</th>}
                </tr>
              </thead>
              <tbody>
                {[...summary].map(([id, s]) => (
                  <tr key={id} className="border-b last:border-0">
                    <td className={td}>
                      {/* Opens that person's days: check-in, check-out, status. */}
                      <Link
                        href={`/attendance?month=${month}&person=${id}`}
                        className="flex items-center gap-2.5 font-medium hover:underline"
                      >
                        <Initials
                          name={who(id)}
                          src={photo(id)}
                          className="size-7 text-xs"
                        />
                        {who(id)}
                      </Link>
                    </td>
                    {STATUSES.map((k) => (
                      <td
                        data-label={t(`statuses.${k}`)}
                        key={k}
                        className={`${td} tabular-nums`}
                      >
                        {s[k] ?? 0}
                      </td>
                    ))}
                    {owner && (
                      <td
                        data-label={t("deductions")}
                        className={`${td} tabular-nums`}
                      >
                        {total(id) || "—"}
                      </td>
                    )}
                  </tr>
                ))}
                {summary.size === 0 && (
                  <tr>
                    <td className={`${td} text-muted-foreground`} colSpan={6}>
                      {t("empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="stack-table w-full min-w-[28rem] text-sm">
              <thead className="text-muted-foreground border-b">
                <tr>
                  <th className={th}>{t("date")}</th>
                  <th className={th}>{t("in")}</th>
                  <th className={th}>{t("out")}</th>
                  <th className={th}>{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {days.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className={td}>{date(r.work_date)}</td>
                    <td data-label={t("in")} className={`${td} tabular-nums`}>
                      {time(r.check_in, locale)}
                    </td>
                    <td data-label={t("out")} className={`${td} tabular-nums`}>
                      {time(r.check_out, locale)}
                    </td>
                    <td data-label={t("status")} className={td}>
                      <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs font-medium">
                        {t(`statuses.${r.status}`)}
                      </span>
                      {r.excused && (
                        <span className="text-muted-foreground ms-2 text-xs">
                          {t("excused")}
                        </span>
                      )}
                      {!r.approved_at && (
                        <span className="text-muted-foreground ms-2 text-xs">
                          {t("waiting")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {days.length === 0 && (
                  <tr>
                    <td className={`${td} text-muted-foreground`} colSpan={4}>
                      {t("empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {(owner || deductions.length > 0) && (
        <section className={card}>
          <h2 className="font-semibold">{t("deductions")}</h2>
          {owner && (
            <form
              action={addDeduction}
              className="flex flex-wrap items-center gap-2"
            >
              {personSelect}
              <Input
                type="date"
                name="work_date"
                defaultValue={today()}
                dir="ltr"
                aria-label={t("date")}
                className={`${field} w-40`}
                required
              />
              <Input
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                required
                placeholder={t("amount")}
                aria-label={t("amount")}
                dir="ltr"
                className={`${field} w-28`}
              />
              <Input
                name="reason"
                maxLength={200}
                placeholder={t("reason")}
                aria-label={t("reason")}
                className={`${field} min-w-40 flex-1`}
              />
              <Button type="submit" variant="chrome" size="pill">
                {t("add")}
              </Button>
            </form>
          )}
          {deductions.length > 0 && (
            <ul className="divide-y">
              {deductions.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
                >
                  {owner && (
                    <Initials
                      name={who(d.profile_id)}
                      src={photo(d.profile_id)}
                      className="size-8 text-xs"
                    />
                  )}
                  <span className="me-auto">
                    {owner ? `${who(d.profile_id)} · ` : ""}
                    {date(d.work_date)} · <b dir="ltr">{d.amount}</b>
                    {d.reason ? ` · ${d.reason}` : ""}
                  </span>
                  {owner && (
                    <form action={deleteDeduction}>
                      <input type="hidden" name="id" value={d.id} />
                      <Button type="submit" variant="ghost" size="pill-sm">
                        {t("delete")}
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
