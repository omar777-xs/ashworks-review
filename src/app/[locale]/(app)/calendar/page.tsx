import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { isMonth, monthRange, today } from "../attendance/constants";
import { colorOf, fillOf, inkOn } from "../projects/constants";
import { addDays } from "../tasks/constants";

type Kind = "task" | "project" | "deliverable";
type Item = {
  key: string;
  label: string;
  href?: string;
  kind: Kind;
  color: string;
  done?: boolean;
};

const shiftMonth = (m: string, d: number) => {
  const [y, mo] = m.split("-").map(Number);
  const n = new Date(Date.UTC(y, mo - 1 + d, 1));
  return `${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}`;
};
// The colour is the project's; the shape tells what kind of date it is.
const shape: Record<Kind, string> = {
  task: "rounded-full",
  project: "rounded-[2px]",
  deliverable: "rotate-45 rounded-[1px]",
};
const nav = buttonVariants({ variant: "outline", size: "pill-sm" });

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Calendar"),
    getAccess(),
    searchParams,
  ]);
  const day = today();
  const month = isMonth(sp.month) ? sp.month : day.slice(0, 7);
  const { from, to } = monthRange(month);

  const supabase = await createClient();
  const [tasks, projects, deliverables] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, due_date, project_id, projects(color)")
      .gte("due_date", from)
      .lt("due_date", to)
      .limit(500),
    supabase
      .from("projects")
      .select("id, name, due_date, color")
      .gte("due_date", from)
      .lt("due_date", to)
      .limit(200),
    supabase
      .from("deliverables")
      .select("id, title, status, due_date, project_id, projects(color)")
      .gte("due_date", from)
      .lt("due_date", to)
      .limit(300),
  ]);

  const byDay = new Map<string, Item[]>();
  const put = (d: string | null, i: Item) =>
    d && byDay.set(d, [...(byDay.get(d) ?? []), i]);
  const editProjects = can(access, "manage_projects");
  ok(tasks).data?.forEach((x) =>
    put(x.due_date, {
      key: `t${x.id}`,
      label: x.title,
      href: `/tasks/${x.id}`,
      kind: "task",
      color: colorOf(x.project_id, x.projects?.color),
      done: x.status === "done",
    }),
  );
  ok(projects).data?.forEach((x) =>
    put(x.due_date, {
      key: `p${x.id}`,
      label: x.name,
      href: editProjects ? `/projects/${x.id}/edit` : undefined,
      kind: "project",
      color: colorOf(x.id, x.color),
    }),
  );
  ok(deliverables).data?.forEach((x) =>
    put(x.due_date, {
      key: `d${x.id}`,
      label: x.title,
      kind: "deliverable",
      color: colorOf(x.project_id, x.projects?.color),
      done: x.status === "done",
    }),
  );

  // Cells are ISO dates; null pads the month grid before day 1.
  const [y, mo] = month.split("-").map(Number);
  const cells: (string | null)[] = [
    // The week starts on Saturday.
    ...Array((new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 1) % 7).fill(null),
    ...Array.from(
      { length: new Date(Date.UTC(y, mo, 0)).getUTCDate() },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      ...o,
      timeZone: "UTC",
    });
  const title = fmt(`${month}-01`, { month: "long", year: "numeric" });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    fmt(addDays("2026-11-07", i), { weekday: "short" }),
  );

  // Each date is a small card in its project's colour; the text turns black or white to stay readable.
  const chip = (i: Item) => {
    const inner = (
      <>
        <i
          className={cn("size-1.5 shrink-0 bg-current", shape[i.kind])}
          aria-hidden
        />
        {/* Done is struck through only: fading it as well made it hard to read on light colours. */}
        <span className={cn("truncate", i.done && "line-through")}>
          {i.label}
        </span>
      </>
    );
    const cls =
      "flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-black/10 ring-inset dark:ring-white/15";
    const style = { background: fillOf(i.color), color: inkOn(i.color) };
    return i.href ? (
      <Link
        key={i.key}
        href={i.href}
        className={cn(cls, "hover:opacity-85")}
        style={style}
      >
        {inner}
      </Link>
    ) : (
      <div key={i.key} className={cls} style={style}>
        {inner}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")}>
        <div className="flex items-center gap-2">
          <Link
            href={`/calendar?month=${shiftMonth(month, -1)}`}
            className={nav}
          >
            {t("prev")}
          </Link>
          <span className="min-w-32 text-center text-sm font-medium">
            {title}
          </span>
          <Link
            href={`/calendar?month=${shiftMonth(month, 1)}`}
            className={nav}
          >
            {t("next")}
          </Link>
        </div>
      </PageHeader>
      <div className="text-muted-foreground flex flex-wrap gap-4 text-xs">
        {(["task", "project", "deliverable"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <i
              className={cn("bg-foreground/60 size-2", shape[k])}
              aria-hidden
            />
            {t(`kinds.${k}`)}
          </span>
        ))}
      </div>

      <div className="bg-border hidden grid-cols-7 gap-px overflow-hidden rounded-2xl border md:grid">
        {weekdays.map((w) => (
          <div
            key={w}
            className="bg-muted/50 p-2 text-center text-xs font-medium"
          >
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          const items = (d && byDay.get(d)) || [];
          return (
            <div
              key={d ?? `pad${i}`}
              className={cn(
                "bg-background flex min-h-24 flex-col gap-1 p-2",
                d === day && "bg-muted/40",
              )}
            >
              {d && (
                <>
                  <span className="text-muted-foreground text-xs" dir="ltr">
                    {Number(d.slice(8))}
                  </span>
                  {items.slice(0, 4).map(chip)}
                  {items.length > 4 && (
                    <span className="text-muted-foreground text-xs">
                      +{items.length - 4}
                    </span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 md:hidden">
        {cells.map((d) => {
          const items = (d && byDay.get(d)) || [];
          return (
            d &&
            items.length > 0 && (
              <div
                key={d}
                className="bg-card flex flex-col gap-1.5 rounded-2xl border p-4"
              >
                <b className="text-sm">
                  {fmt(d, { weekday: "short", day: "numeric", month: "short" })}
                </b>
                {items.map(chip)}
              </div>
            )
          );
        })}
        {byDay.size === 0 && (
          <p className="text-muted-foreground text-sm">{t("empty")}</p>
        )}
      </div>
    </div>
  );
}
