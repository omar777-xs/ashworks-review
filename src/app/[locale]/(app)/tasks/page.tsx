import { Plus } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { face } from "@/lib/avatar";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import {
  cairoInstant,
  isMonth,
  monthRange,
  today,
} from "../attendance/constants";
import { Board, type BoardTask } from "./board";
import {
  DUE,
  PRIORITIES,
  STATUSES,
  UUID,
  addDays,
  daysAgo,
  type TaskFilters,
} from "./constants";
import { Filters } from "./filters";
import { getTaskFormOptions } from "./form-data";
import { TaskList } from "./task-list";

type Params = Partial<Record<keyof TaskFilters, string>>;

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Params>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Tasks"),
    getAccess(),
    searchParams,
  ]);
  const manage = can(access, "manage_tasks");
  const staff = access?.role !== "employee";
  const uuid = (v?: string) => (v && UUID.test(v) ? v : undefined);
  // Unknown values are ignored, so a hand-edited link never breaks the page.
  const f: TaskFilters = {
    project: uuid(sp.project),
    status: STATUSES.find((s) => s === sp.status),
    priority: PRIORITIES.find((p) => p === sp.priority),
    person: staff ? uuid(sp.person) : undefined,
    due: DUE.find((d) => d === sp.due),
    month: isMonth(sp.month) ? sp.month : undefined,
    q: (sp.q ?? "")
      // "*" is a wildcard to the database API (like %), so it is dropped: a search is literal.
      .replaceAll("*", "")
      .trim()
      .slice(0, 80),
    view: sp.view === "list" ? "list" : "board",
  };
  // Done tasks leave the board after 30 days, the Done filter too; a search or
  // a month still finds older ones.
  const recent = !f.q && !f.month;
  const day = today();

  const supabase = await createClient();
  const [options, mine] = await Promise.all([
    getTaskFormOptions(),
    f.person
      ? supabase
          .from("task_assignees")
          .select("task_id")
          .eq("profile_id", f.person)
          .limit(1000)
      : null,
  ]);

  let q = supabase
    .from("tasks")
    .select(
      "id, title, status, priority, due_date, review_round, position, projects(name, clients(name)), task_assignees(profiles(full_name, avatar_url))",
    )
    // The order people set on the board (one shared order per column).
    .order("position")
    .order("created_at", { ascending: false })
    .limit(500);
  if (recent) q = q.or(`status.neq.done,completed_at.gte."${daysAgo(30)}"`);
  if (f.project) q = q.eq("project_id", f.project);
  if (f.status) q = q.eq("status", f.status);
  if (f.priority) q = q.eq("priority", f.priority);
  if (f.q) q = q.ilike("title", `%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (f.month) {
    const { from, to } = monthRange(f.month);
    q = q
      .gte("created_at", cairoInstant(from, "00:00"))
      .lt("created_at", cairoInstant(to, "00:00"));
  }
  if (mine)
    q = q.in(
      "id",
      (ok(mine).data ?? []).map((r) => r.task_id),
    );
  if (f.due === "overdue") q = q.lt("due_date", day).neq("status", "done");
  if (f.due === "today") q = q.eq("due_date", day);
  if (f.due === "week")
    q = q.gte("due_date", day).lte("due_date", addDays(day, 6));
  if (f.due === "none") q = q.is("due_date", null);
  const { data, error } = await q;

  // "20 Nov": formatted here once, so the board (a client component) shows the server's text.
  const short = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const tasks: BoardTask[] = (data ?? []).map((x) => ({
    id: x.id,
    title: x.title,
    status: x.status,
    priority: x.priority,
    due: x.due_date,
    dueLabel: x.due_date ? short(x.due_date) : null,
    round: x.review_round,
    position: x.position,
    project: x.projects?.name ?? "",
    client: x.projects?.clients?.name ?? "",
    people: x.task_assignees
      .filter((a) => a.profiles?.full_name)
      .map((a) => face(a.profiles)),
  }));

  // The current filters as link params: the status pills and the view switch change one of them.
  const { view, ...rest } = f;
  const query = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => !!v),
  ) as Record<string, string>;
  const noStatus = { ...query };
  delete noStatus.status;
  if (view === "list") noStatus.view = view;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={staff ? t("title") : t("myTitle")} sub={t("sub")}>
        {manage && (
          <Link
            href="/tasks/new"
            className={buttonVariants({ variant: "chrome", size: "pill" })}
          >
            <Plus aria-hidden />
            {t("add")}
          </Link>
        )}
      </PageHeader>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t("status")}
          items={[undefined, ...STATUSES].map((s) => ({
            key: s ?? "all",
            href: {
              pathname: "/tasks",
              query: s ? { ...noStatus, status: s } : noStatus,
            },
            label: s ? t(`statuses.${s}`) : t("all"),
            active: f.status === s,
          }))}
        />
        <Segmented
          label={t("views.label")}
          items={(["board", "list"] as const).map((v) => ({
            key: v,
            href: {
              pathname: "/tasks",
              query: v === "list" ? { ...query, view: v } : query,
            },
            label: t(`views.${v}`),
            active: v === view,
          }))}
        />
      </div>
      <Filters
        f={f}
        active={Object.keys(query).length > 0}
        projects={options.projects}
        people={staff ? options.people : null}
      />
      {error ? (
        <p className="text-destructive text-sm">{t("loadError")}</p>
      ) : tasks.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : f.view === "list" ? (
        <TaskList tasks={tasks} today={day} />
      ) : (
        <Board
          tasks={tasks}
          manage={manage}
          approve={can(access, "approve_tasks")}
        />
      )}
      {recent && (
        <p className="text-muted-foreground text-xs">{t("doneWindow")}</p>
      )}
    </div>
  );
}
