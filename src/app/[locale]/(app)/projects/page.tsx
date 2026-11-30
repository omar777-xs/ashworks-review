import { Suspense } from "react";
import { Plus } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import { PROJECT_STATUSES, colorOf, fillOf } from "./constants";
import { ProjectsSkeleton } from "./skeleton";
import { MonthArchive } from "./month-archive";
import { isMonth, today } from "../attendance/constants";

const PAGE_SIZE = 20;
type Filter = (typeof PROJECT_STATUSES)[number] | "all";
const th =
  "px-4 py-3 text-start text-[0.7rem] font-medium tracking-wider uppercase";
const td = "px-4 py-3";
/** A small dot of colour in front of each status (the rest stays black / chrome). */
const STATUS_DOT: Record<Filter & string, string> = {
  all: "",
  active: "bg-emerald-500",
  postponed: "bg-amber-500",
  completed: "bg-sky-500",
  archived: "bg-muted-foreground",
};

export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    page?: string;
    q?: string;
    status?: string;
    month?: string;
  }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Projects"),
    getAccess(),
    searchParams,
  ]);
  const manage = can(access, "manage_projects");
  const q = (sp.q ?? "")
    // "*" is a wildcard to the database API (like %), so it is dropped: a search is literal.
    .replaceAll("*", "")
    .trim()
    .slice(0, 80);
  const status: Filter = PROJECT_STATUSES.find((s) => s === sp.status) ?? "all";
  // ?month=YYYY-MM: the month archive instead of the list.
  const month = isMonth(sp.month) ? sp.month : null;

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader
        title={t("title")}
        sub={access?.role === "employee" ? t("mySub") : t("sub")}
      >
        {manage && (
          <Link
            href="/projects/new"
            className={buttonVariants({ variant: "chrome", size: "pill" })}
          >
            <Plus aria-hidden />
            {t("add")}
          </Link>
        )}
      </PageHeader>
      <form className="flex flex-wrap items-center gap-2">
        <label htmlFor="archive-month" className="text-sm font-medium">
          {t("archive.label")}
        </label>
        <Input
          id="archive-month"
          name="month"
          type="month"
          dir="ltr"
          defaultValue={month ?? ""}
          className="h-9 w-44 rounded-full px-3.5"
        />
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "pill" })}
        >
          {t("archive.show")}
        </button>
        {month && (
          <Link
            href="/projects"
            className={buttonVariants({ variant: "ghost", size: "pill" })}
          >
            {t("archive.back")}
          </Link>
        )}
      </form>
      {month ? (
        <Suspense key={month} fallback={<ProjectsSkeleton />}>
          <MonthArchive month={month} />
        </Suspense>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label={t("status")}
              items={(["all", ...PROJECT_STATUSES] as const).map((s) => ({
                key: s,
                href: {
                  pathname: "/projects",
                  query: {
                    ...(q ? { q } : {}),
                    ...(s === "all" ? {} : { status: s }),
                  },
                },
                label: s === "all" ? t("all") : t(`statuses.${s}`),
                active: s === status,
              }))}
            />
            <form className="flex w-full max-w-sm gap-2 sm:w-auto">
              {status !== "all" && (
                <input type="hidden" name="status" value={status} />
              )}
              <Input
                name="q"
                type="search"
                defaultValue={q}
                placeholder={t("search")}
                aria-label={t("search")}
                className="h-9 rounded-full px-3.5"
              />
              <button
                type="submit"
                className={buttonVariants({ variant: "outline", size: "pill" })}
              >
                {t("searchButton")}
              </button>
            </form>
          </div>
          <Suspense
            key={`${q}-${status}-${sp.page}`}
            fallback={<ProjectsSkeleton />}
          >
            <ProjectsTable
              page={sp.page}
              q={q}
              status={status}
              manage={manage}
              locale={locale}
            />
          </Suspense>
        </>
      )}
    </div>
  );
}

async function ProjectsTable({
  page,
  q,
  status,
  manage,
  locale,
}: {
  page?: string;
  q: string;
  status: Filter;
  manage: boolean;
  locale: string;
}) {
  const t = await getTranslations("Projects");
  const current = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);
  const from = (current - 1) * PAGE_SIZE;

  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select(
      "id, name, status, due_date, is_sensitive, color, kind, clients(id, name)",
      { count: "exact" },
    )
    .order("name")
    .range(from, from + PAGE_SIZE - 1);
  // "All" hides archived projects; archived has its own tab.
  query =
    status === "all"
      ? query.neq("status", "archived")
      : query.eq("status", status);
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, count, error } = await query;

  if (error)
    return <p className="text-destructive text-sm">{t("loadError")}</p>;
  const rows = data ?? [];
  if (rows.length === 0)
    return (
      <p className="text-muted-foreground">{q ? t("noResults") : t("empty")}</p>
    );

  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const now = today();
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const href = (p: number) => ({
    pathname: "/projects" as const,
    query: {
      ...(q ? { q } : {}),
      ...(status === "all" ? {} : { status }),
      page: String(p),
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-card relative overflow-x-auto rounded-2xl border">
        <table className="stack-table w-full min-w-[40rem] text-sm">
          <thead className="text-muted-foreground border-b">
            <tr>
              <th className={th}>{t("name")}</th>
              <th className={th}>{t("client")}</th>
              <th className={th}>{t("status")}</th>
              <th className={th}>{t("dueDate")}</th>
              {manage && (
                <th className={th}>
                  <span className="sr-only">{t("edit")}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              // The whole row opens the project (the name's link covers it); rows rise in one
              // after another (globals.css .enter-fade).
              <tr
                key={p.id}
                className="enter-fade hover:bg-muted/40 relative border-b transition-colors last:border-0"
                style={{ "--i": i } as React.CSSProperties}
              >
                <td className={`${td} font-medium`}>
                  <span className="flex items-center gap-2.5">
                    {/* The project colour, as on the calendar. */}
                    <i
                      aria-hidden
                      className="size-3 shrink-0 rounded-full ring-1 ring-black/10 ring-inset"
                      style={{ background: fillOf(colorOf(p.id, p.color)) }}
                    />
                    <Link
                      href={`/projects/${p.id}`}
                      className="after:absolute after:inset-0 hover:underline"
                    >
                      <bdi>{p.name}</bdi>
                    </Link>
                    {p.kind && (
                      <span className="bg-muted rounded-full px-2 py-0.5 text-xs font-normal">
                        <bdi>{p.kind}</bdi>
                      </span>
                    )}
                    {p.is_sensitive && (
                      <span className="text-muted-foreground rounded-full border px-2 py-0.5 text-xs font-normal">
                        {t("sensitiveBadge")}
                      </span>
                    )}
                  </span>
                </td>
                <td data-label={t("client")} className={td}>
                  {p.clients ? (
                    <Link
                      href={`/clients/${p.clients.id}`}
                      className="relative z-10 flex w-fit items-center gap-2 hover:underline"
                    >
                      <Initials
                        name={p.clients.name}
                        plain
                        className="size-6 text-[0.6rem]"
                      />
                      <bdi>{p.clients.name}</bdi>
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label={t("status")} className={td}>
                  <span className="bg-muted inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                    <i
                      aria-hidden
                      className={`size-1.5 rounded-full ${STATUS_DOT[p.status]}`}
                    />
                    {t(`statuses.${p.status}`)}
                  </span>
                </td>
                <td
                  data-label={t("dueDate")}
                  className={`${td} whitespace-nowrap ${
                    // A running project past its due date reads red.
                    p.status === "active" && p.due_date && p.due_date < now
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  {p.due_date ? day(p.due_date) : "—"}
                </td>
                {manage && (
                  <td className={`${td} text-end`}>
                    <Link
                      href={`/projects/${p.id}/edit`}
                      className={`${buttonVariants({
                        variant: "outline",
                        size: "pill-sm",
                      })} relative z-10`}
                    >
                      {t("edit")}
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav
          className="flex items-center justify-between text-sm"
          aria-label="pagination"
        >
          {current > 1 ? (
            <Link
              href={href(current - 1)}
              className={buttonVariants({ variant: "outline", size: "pill" })}
            >
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            {current} / {pages}
          </span>
          {current < pages ? (
            <Link
              href={href(current + 1)}
              className={buttonVariants({ variant: "outline", size: "pill" })}
            >
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
