import { notFound } from "next/navigation";
import {
  CalendarRange,
  CircleCheck,
  FolderOpen,
  Link2,
  ListTodo,
  Loader,
  Palette,
  Target,
  Timer,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ClientLinks } from "@/components/client-links";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { face } from "@/lib/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Stack } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import { UUID } from "../../tasks/constants";
import { PriorityPill } from "../../tasks/priority-pill";
import { cairoDate, isMonth, today } from "../../attendance/constants";
import { onTimeStats } from "../../dashboard/stats";
import { CountUp } from "../../dashboard/count-up";
import { colorOf, fillOf } from "../constants";

const panel = "bg-card flex flex-col gap-4 rounded-2xl border p-5";
const tile = "bg-card flex flex-col gap-2 rounded-2xl border p-4";

type Tile = { label: string; n: string; icon: LucideIcon; warn?: boolean };

/**
 * One project as a whole: what it is, how far it got, and every task with who
 * worked on it and the links they delivered. ?month=YYYY-MM shows the tasks approved that month
 * (the month a task belongs to in the archive). RLS decides who may open it. The blocks rise in
 * one after another and the numbers count up (globals.css .enter / .count-now), CSS only.
 */
export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [project, tasks, access, t, tt, sp] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, name, status, color, kind, scope, start_date, due_date, drive_url, client_id, clients(name, strategy_url, branding_url)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("tasks")
      .select(
        "id, title, status, priority, due_date, completed_at, created_at, task_types(name_ar, name_en), task_assignees(profiles(full_name, avatar_url)), task_links(id, label, url)",
      )
      .eq("project_id", id)
      .order("created_at", { ascending: false })
      .limit(500),
    getAccess(),
    getTranslations("Projects"),
    getTranslations("Tasks"),
    searchParams,
  ]);
  const p = ok(project).data;
  if (!p) notFound();
  const all = ok(tasks).data ?? [];
  const month = isMonth(sp.month) ? sp.month : null;
  const doneMonth = (x: { completed_at: string | null }) =>
    x.completed_at ? cairoDate(x.completed_at).slice(0, 7) : null;

  // Months that have an approved task, newest first (the month pills).
  const months = [
    ...new Set(all.map(doneMonth).filter((m): m is string => !!m)),
  ].sort((a, b) => b.localeCompare(a));
  const shown = month ? all.filter((x) => doneMonth(x) === month) : all;

  const now = today();
  const done = shown.filter((x) => x.status === "done");
  const open = shown.filter((x) => x.status !== "done");
  const overdue = open.filter((x) => x.due_date && x.due_date < now).length;
  const { onTime, dated } = onTimeStats(done);
  // Everyone on the shown tasks, once each.
  const people = [
    ...new Map(
      shown.flatMap((x) =>
        x.task_assignees
          .filter((a) => a.profiles?.full_name)
          .map((a) => [a.profiles!.full_name, face(a.profiles)] as const),
      ),
    ).values(),
  ];

  // Approved tasks newest first, then open tasks by due date; grouped by task type.
  const ordered = [
    ...done.sort((a, b) =>
      (b.completed_at ?? "").localeCompare(a.completed_at ?? ""),
    ),
    ...open.sort((a, b) =>
      (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
    ),
  ];
  const typeName = (x: (typeof all)[number]) =>
    (locale === "ar" ? x.task_types?.name_ar : x.task_types?.name_en) ??
    t("page.noType");
  const groups = new Map<string, typeof ordered>();
  for (const x of ordered) {
    const k = typeName(x);
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }

  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const monthName = (m: string) =>
    new Date(`${m}-01T00:00:00Z`).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  const color = colorOf(p.id, p.color);
  const progress = shown.length
    ? Math.round((done.length / shown.length) * 100)
    : 0;
  const tiles: Tile[] = [
    { label: t("page.tasks"), n: String(shown.length), icon: ListTodo },
    { label: t("page.done"), n: String(done.length), icon: CircleCheck },
    { label: t("page.open"), n: String(open.length), icon: Loader },
    {
      label: t("page.overdue"),
      n: String(overdue),
      icon: TriangleAlert,
      warn: overdue > 0,
    },
    {
      label: t("page.onTime"),
      n: dated ? `${Math.round((onTime / dated) * 100)}%` : "—",
      icon: Timer,
    },
  ];
  // Entrance order of each block (globals.css .enter reads --i).
  let order = 0;
  const enter = () => ({ "--i": order++ }) as React.CSSProperties;

  return (
    <div className="count-now flex flex-col gap-5">
      <div className="enter" style={enter()}>
        <PageHeader
          title={
            <span className="flex items-center gap-3">
              <span
                aria-hidden
                className="size-3.5 shrink-0 rounded-full border"
                style={{ background: fillOf(color) }}
              />
              <bdi>{p.name}</bdi>
            </span>
          }
          sub={
            p.clients?.name && (
              <Link
                href={`/clients/${p.client_id}`}
                className="hover:text-foreground underline-offset-4 hover:underline"
              >
                <bdi>{p.clients.name}</bdi>
              </Link>
            )
          }
        >
          {can(access, "manage_projects") && (
            <Link
              href={`/projects/${p.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "pill" })}
            >
              {t("edit")}
            </Link>
          )}
        </PageHeader>
      </div>

      <section
        className={cn(panel, "enter relative overflow-hidden")}
        style={enter()}
      >
        {/* The project's colour as a thin top edge, like its chip on the calendar. */}
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: fillOf(color) }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-foreground text-background rounded-full px-2.5 py-0.5 text-xs font-medium">
            {t(`statuses.${p.status}`)}
          </span>
          {p.kind && (
            <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs font-medium">
              <bdi>{p.kind}</bdi>
            </span>
          )}
          <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CalendarRange aria-hidden className="size-4" />
            {t("page.dates", {
              start: day(p.start_date),
              due: p.due_date ? day(p.due_date) : "—",
            })}
          </span>
          {/* The project's Drive folder, then the client's strategy plan and branding. */}
          <div className="ms-auto flex flex-wrap gap-2">
            <ClientLinks
              size="pill-sm"
              links={[
                {
                  href: p.drive_url,
                  label: t("page.openDrive"),
                  icon: FolderOpen,
                },
                {
                  href: p.clients?.strategy_url,
                  label: t("page.openStrategy"),
                  icon: Target,
                },
                {
                  href: p.clients?.branding_url,
                  label: t("page.openBranding"),
                  icon: Palette,
                },
              ]}
            />
          </div>
        </div>
        {p.scope && (
          <div className="flex flex-col gap-1 text-sm">
            <h2 className="text-muted-foreground text-xs">{t("page.scope")}</h2>
            <p className="whitespace-pre-wrap">{p.scope}</p>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {t("page.progress", { done: done.length, total: shown.length })}
            </span>
            <span className="text-lg font-semibold tabular-nums">
              <CountUp value={`${progress}%`} />
            </span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="grow-in bg-foreground/80 h-full rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </section>

      {months.length > 0 && (
        <div className="enter" style={enter()}>
          <Segmented
            label={t("page.months")}
            items={[
              {
                key: "all",
                href: { pathname: `/projects/${p.id}` },
                label: t("page.allMonths"),
                active: !month,
              },
              ...months.map((m) => ({
                key: m,
                href: { pathname: `/projects/${p.id}`, query: { month: m } },
                label: monthName(m),
                active: m === month,
              })),
            ]}
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((x) => (
          <div key={x.label} className={cn(tile, "enter")} style={enter()}>
            <span className="text-muted-foreground flex items-start justify-between gap-2 text-xs">
              {x.label}
              <x.icon aria-hidden className="size-4 shrink-0" />
            </span>
            <span
              className={cn(
                "text-3xl font-semibold tracking-tight tabular-nums",
                x.warn && "text-destructive",
              )}
            >
              <CountUp value={x.n} />
            </span>
          </div>
        ))}
        <div className={cn(tile, "enter")} style={enter()}>
          <span className="text-muted-foreground flex items-start justify-between gap-2 text-xs">
            {t("page.people")}
            <Users aria-hidden className="size-4 shrink-0" />
          </span>
          <span className="flex min-h-9 items-center">
            {people.length ? <Stack people={people} max={5} /> : "—"}
          </span>
        </div>
      </div>

      {ordered.length === 0 ? (
        <p className="text-muted-foreground enter text-sm" style={enter()}>
          {t("page.empty")}
        </p>
      ) : (
        [...groups].map(([name, rows]) => (
          <section key={name} className={cn(panel, "enter")} style={enter()}>
            <h2 className="font-semibold">
              <bdi>{name}</bdi>{" "}
              <span className="text-muted-foreground font-normal">
                {rows.length}
              </span>
            </h2>
            <ul className="-mx-2 flex flex-col">
              {rows.map((x) => {
                const faces = x.task_assignees
                  .filter((a) => a.profiles?.full_name)
                  .map((a) => face(a.profiles));
                return (
                  <li
                    key={x.id}
                    className="hover:bg-muted/40 flex flex-col gap-2 rounded-xl px-2 py-3 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <Link
                        href={`/tasks/${x.id}`}
                        // Its own line on phones, so the pills never squeeze the title away.
                        className="min-w-0 basis-full truncate font-medium hover:underline sm:flex-1 sm:basis-0"
                      >
                        <bdi>{x.title}</bdi>
                      </Link>
                      <PriorityPill
                        priority={x.priority}
                        label={tt(`priorities.${x.priority}`)}
                      />
                      <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs font-medium">
                        {tt(`statuses.${x.status}`)}
                      </span>
                      <Stack people={faces} />
                      <span className="text-muted-foreground min-w-28 shrink-0 text-end text-xs whitespace-nowrap">
                        {x.completed_at
                          ? t("page.doneOn", {
                              date: day(cairoDate(x.completed_at)),
                            })
                          : x.due_date
                            ? t("page.dueOn", { date: day(x.due_date) })
                            : "—"}
                      </span>
                    </div>
                    {x.task_links.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5">
                        {x.task_links.map((l) => (
                          <li key={l.id}>
                            <a
                              href={l.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={l.url}
                              className="hover:bg-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                            >
                              <Link2 aria-hidden className="size-3" />
                              <bdi>{l.label}</bdi>
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
