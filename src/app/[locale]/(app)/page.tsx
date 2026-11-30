import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CircleCheck,
  CircleDashed,
  Eye,
  Loader,
  PackageCheck,
  Plus,
  RotateCcw,
  Timer,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { isRtl, routing } from "@/i18n/routing";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { avatarUrl } from "@/lib/avatar";
import { ok } from "@/lib/db";
import { cn } from "@/lib/utils";
import { STATUSES, addDays, type TaskStatus } from "./tasks/constants";
import {
  STATUSES as ATTENDANCE,
  cairoDate,
  cairoInstant,
  today,
} from "./attendance/constants";
import { periodOf } from "./dashboard/period";
import { PeriodBar } from "./dashboard/period-bar";
import { lastWeeks, monthWeeks, onTimeStats } from "./dashboard/stats";
import { CompletedChart } from "./dashboard/completed-chart";
import { CountUp } from "./dashboard/count-up";
import { IntroDone } from "./dashboard/intro";
import { WeekBars } from "./dashboard/week-bars";
import { Leaderboard } from "./dashboard/leaderboard";
import { LatestAnnouncement } from "./announcements/latest";
import { TeamNumbers } from "./dashboard/team-numbers";
import { MyDay } from "./dashboard/my-day";
import { Initials } from "@/components/initials";
import { Joined } from "@/components/bidi";

const panel = "bg-card flex flex-col gap-4 rounded-2xl border p-5";
const tile = "bg-card flex flex-col gap-3 rounded-2xl border p-5";

const STATUS_ICON: Record<TaskStatus, LucideIcon> = {
  todo: CircleDashed,
  in_progress: Loader,
  in_review: Eye,
  changes_requested: RotateCcw,
  done: CircleCheck,
};

type Tile = {
  label: string;
  n: string;
  icon: LucideIcon;
  href?: string;
  warn?: boolean;
  note?: string;
};

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ day?: string; month?: string }>;
}) {
  const { locale } = await params;
  // Any one-segment address (a stray file name like "/foo.png") lands here as a "locale".
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t, tasksT, attT, access, sp] = await Promise.all([
    getTranslations("Dashboard"),
    getTranslations("Tasks"),
    getTranslations("Attendance"),
    getAccess(),
    searchParams,
  ]);
  if (!access) return null;
  const day = today();
  const p = periodOf(sp, day);
  // The completed-tasks chart: six weeks ending with the period's last day.
  const lastDay = p.live ? day : addDays(p.to, -1);
  const weeksFrom = addDays(lastDay, -41);
  const supabase = await createClient();
  const count = (table: "tasks" | "attendance" | "requests") =>
    supabase.from(table).select("id", { count: "exact", head: true });

  const approver = can(access, "view_attendance");
  const requests = can(access, "manage_requests");
  const staff = access.role !== "employee";
  // Every number follows RLS: an employee counts their own tasks and attendance, an owner counts everything.
  const [
    snap,
    first,
    done,
    due,
    created,
    att,
    pending,
    openRequests,
    sixWeeks,
    faces,
  ] = await Promise.all([
    // Status counts at the end of the period (right now, for today or this month).
    supabase.rpc("dashboard_tasks_at", {
      at: p.toAt,
      day: p.live ? day : p.to,
    }),
    supabase
      .from("task_status_log")
      .select("changed_at")
      .order("changed_at")
      .limit(1),
    supabase
      .from("tasks")
      .select(
        "id, title, due_date, completed_at, task_assignees(profiles(full_name))",
      )
      .eq("status", "done")
      .gte("completed_at", p.fromAt)
      .lt("completed_at", p.toAt)
      .order("completed_at", { ascending: false })
      .limit(1000),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .gte("due_date", p.from)
      .lt("due_date", p.to),
    count("tasks").gte("created_at", p.fromAt).lt("created_at", p.toAt),
    supabase
      .from("attendance")
      .select("status")
      .gte("work_date", p.from)
      .lt("work_date", p.to)
      .limit(2000),
    p.live && approver ? count("attendance").is("approved_at", null) : null,
    p.live && requests ? count("requests").eq("status", "open") : null,
    supabase
      .from("tasks")
      .select("completed_at")
      .eq("status", "done")
      .gte("completed_at", cairoInstant(weeksFrom, "00:00"))
      .lt("completed_at", cairoInstant(addDays(lastDay, 1), "00:00"))
      .limit(3000),
    // Photos for the workload list.
    supabase.from("profiles").select("id, avatar_url").limit(500),
  ]);

  const now = ok(snap).data;
  const photos = new Map(
    (ok(faces).data ?? []).map((f) => [f.id, avatarUrl(f.avatar_url)]),
  );
  // Status history starts with the status log; earlier periods have no status numbers.
  const since = ok(first).data?.[0]?.changed_at;
  const known = !since || p.toAt > since;
  const finished = ok(done).data ?? [];
  const { onTime, dated } = onTimeStats(finished);
  const attendance = new Map<string, number>();
  for (const r of ok(att).data ?? [])
    attendance.set(r.status, (attendance.get(r.status) ?? 0) + 1);

  const status: Tile[] = [
    ...STATUSES.map((s) => ({
      label: tasksT(`statuses.${s}`),
      icon: STATUS_ICON[s],
      n: known ? String(now?.status[s] ?? 0) : "—",
      href: p.live ? `/tasks?status=${s}` : undefined,
    })),
    {
      label: t("overdue"),
      icon: TriangleAlert,
      n: known ? String(now?.overdue ?? 0) : "—",
      href: p.live ? "/tasks?due=overdue" : undefined,
      warn: known && (now?.overdue ?? 0) > 0,
    },
  ];
  const period: Tile[] = [
    { label: t("delivered"), icon: PackageCheck, n: String(finished.length) },
    { label: t("dueIn"), icon: CalendarClock, n: String(ok(due).count ?? 0) },
    {
      label: t("onTime"),
      icon: Timer,
      n: dated ? `${Math.round((onTime / dated) * 100)}%` : "—",
      note: dated ? t("onTimeOf", { a: onTime, b: dated }) : t("onTimeNone"),
    },
    { label: t("created"), icon: Plus, n: String(ok(created).count ?? 0) },
  ];
  const needs = [
    pending && {
      href: "/attendance?pending=1",
      label: t("pendingAttendance"),
      n: ok(pending).count ?? 0,
    },
    openRequests && {
      href: "/requests?status=open",
      label: t("openRequests"),
      n: ok(openRequests).count ?? 0,
    },
  ].filter((x) => !!x);
  const workload = known ? (now?.workload ?? []) : [];
  const busiest = workload[0]?.n ?? 1;
  const weeks = p.mode === "month" ? monthWeeks(finished, p.key) : null;
  const completed = lastWeeks(ok(sixWeeks).data ?? [], lastDay);
  const rtl = isRtl(locale);
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      ...o,
      timeZone: "UTC",
    });
  const long = { day: "numeric", month: "long", year: "numeric" } as const;
  const heading =
    p.mode === "month"
      ? fmt(`${p.key}-01`, { month: "long", year: "numeric" })
      : fmt(p.key, { weekday: "long", ...long });
  const ago = (iso: string) =>
    (Date.parse(`${day}T00:00:00Z`) -
      Date.parse(`${cairoDate(iso)}T00:00:00Z`)) /
    864e5;

  const tiles = (list: Tile[], cols: string) => (
    <div className={cn("grid grid-cols-2 gap-3", cols)}>
      {list.map((s) => {
        const body = (
          <>
            <span className="text-muted-foreground flex items-start justify-between gap-2 text-sm">
              {s.label}
              <s.icon className="size-4 shrink-0" aria-hidden />
            </span>
            <span
              className={cn(
                "text-4xl font-semibold tracking-tight tabular-nums",
                s.warn && "text-destructive",
              )}
            >
              <CountUp value={s.n} />
            </span>
            {s.note && (
              <span className="text-muted-foreground text-xs">{s.note}</span>
            )}
          </>
        );
        return s.href ? (
          <Link
            key={s.label}
            href={s.href}
            className={cn(tile, "lift hover:bg-accent")}
          >
            {body}
          </Link>
        ) : (
          <div key={s.label} className={tile}>
            {body}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="intro flex flex-col gap-5">
      <IntroDone period={`${p.mode}:${p.key}`} />
      <header className="flex flex-col gap-3">
        <div>
          <h1 className="text-2xl font-medium md:text-3xl">
            {t("welcome", { name: access.name })}
          </h1>
          <p className="text-muted-foreground text-sm">{heading}</p>
        </div>
        <PeriodBar p={p} today={day} />
      </header>

      <LatestAnnouncement locale={locale} />

      {/* An employee's "My day" comes first on phones and tablets and sits at
          the top of the side column on wide screens: it is its own grid item, placed by xl:. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] xl:grid-rows-[auto_1fr]">
        {!staff && (
          <div className="min-w-0 xl:col-start-2 xl:row-start-1">
            <MyDay userId={access.userId} locale={locale} />
          </div>
        )}
        <div
          className={cn(
            "flex min-w-0 flex-col gap-4",
            !staff && "xl:col-start-1 xl:row-span-2 xl:row-start-1",
          )}
        >
          <section className="flex flex-col gap-3">
            <h2 className="font-medium">
              {p.live ? t("statusNow") : t("statusAtEnd")}
            </h2>
            {!known && since && (
              <p className="text-muted-foreground text-sm">
                {t("noHistory", { date: fmt(cairoDate(since), long) })}
              </p>
            )}
            {tiles(status, "sm:grid-cols-3")}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-medium">
              {p.mode === "month" ? t("inMonth") : t("inDay")}
            </h2>
            {tiles(period, "sm:grid-cols-4")}
          </section>

          <section className={panel}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">{t("completed")}</h2>
              <span className="text-muted-foreground rounded-full border px-2.5 py-0.5 text-xs">
                {t("lastWeeks")}
              </span>
            </div>
            <CompletedChart
              // A new period redraws the line (the draw animation runs on mount).
              key={`${p.mode}:${p.key}`}
              values={completed.values}
              shortLabels={completed.starts.map((d) =>
                fmt(d, { day: "numeric", month: "numeric" }),
              )}
              labels={completed.starts.map((d) =>
                fmt(d, { day: "numeric", month: "short" }),
              )}
              title={t("completed")}
              rtl={rtl}
            />
          </section>

          {needs.length > 0 && (
            <section className={panel}>
              <h2 className="font-medium">{t("needsYou")}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {needs.map((s) => (
                  <Link
                    key={s.label}
                    href={s.href}
                    className="hover:bg-accent flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <span className="text-sm">{s.label}</span>
                    <span className="text-xl font-medium tabular-nums">
                      {s.n}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {weeks && (
            <section className={panel}>
              <h2 className="font-medium">{t("weekly")}</h2>
              <WeekBars
                values={weeks.values}
                labels={weeks.labels}
                title={t("weekly")}
              />
            </section>
          )}
          {/* Attendance, workload and recent deliveries side by side under the numbers. */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className={panel}>
              <h2 className="font-medium">{t("attendance")}</h2>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {ATTENDANCE.map((s) => (
                  <div
                    key={s}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3"
                  >
                    <dt className="text-muted-foreground">
                      {attT(`statuses.${s}`)}
                    </dt>
                    <dd className="text-lg font-medium tabular-nums">
                      {attendance.get(s) ?? 0}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {staff && (
              <section className={panel}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-semibold">{t("workload")}</h2>
                  <Link
                    href="/teams"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
                  >
                    {t("viewAll")}
                    <Arrow className="size-3.5" aria-hidden />
                  </Link>
                </div>
                {workload.length === 0 && (
                  <p className="text-muted-foreground text-sm">{t("empty")}</p>
                )}
                <ul className="flex flex-col gap-3">
                  {workload.map((w) => (
                    <li key={w.id} className="flex items-center gap-3 text-sm">
                      <Initials
                        name={w.name || "—"}
                        src={photos.get(w.id)}
                        className="size-7 text-xs"
                      />
                      <span className="w-24 shrink-0 truncate">
                        {w.name || "—"}
                      </span>
                      <span className="bg-muted h-1.5 min-w-0 flex-1 overflow-hidden rounded-full">
                        <span
                          className="bar-grow from-foreground/45 to-foreground block h-full rounded-full bg-gradient-to-r rtl:bg-gradient-to-l"
                          style={{ width: `${(w.n / busiest) * 100}%` }}
                        />
                      </span>
                      <span className="text-muted-foreground w-6 text-end tabular-nums">
                        {w.n}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className={panel}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">{t("recentDone")}</h2>
                <Link
                  href="/tasks?status=done"
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
                >
                  {t("viewAll")}
                  <Arrow className="size-3.5" aria-hidden />
                </Link>
              </div>
              {finished.length === 0 && (
                <p className="text-muted-foreground text-sm">{t("empty")}</p>
              )}
              <ul className="flex flex-col gap-3">
                {finished.slice(0, 5).map((x) => (
                  <li key={x.id} className="flex flex-col gap-0.5 text-sm">
                    <Link
                      href={`/tasks/${x.id}`}
                      className="truncate font-medium hover:underline"
                    >
                      {x.title}
                    </Link>
                    <span className="text-muted-foreground truncate text-xs">
                      {
                        <Joined
                          parts={[
                            x.task_assignees
                              .map((a) => a.profiles?.full_name)
                              .filter(Boolean)
                              .join("، "),
                            x.completed_at &&
                              t("ago", { n: ago(x.completed_at) }),
                          ]}
                        />
                      }
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <div
          className={cn(
            "flex min-w-0 flex-col gap-4",
            !staff && "xl:col-start-2 xl:row-start-2",
          )}
        >
          {!staff && <TeamNumbers />}
          <Leaderboard locale={locale} meId={access.userId} staff={staff} />
        </div>
      </div>
    </div>
  );
}
