import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";

// Every match; the cap only guards against a runaway query and is said on the page.
const LIMIT = 500;
const card = "bg-card flex flex-col gap-1 rounded-2xl border p-5";
const row =
  "hover:bg-muted/40 -mx-5 flex items-center gap-3 px-5 py-2.5 text-sm transition-colors";

/**
 * Search across tasks, projects and clients, every match. RLS keeps everyone to what they may
 * see; the clients group is for owners and admins only, like the clients list.
 */
export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const [t, tasksT, projectsT, access] = await Promise.all([
    getTranslations("Search"),
    getTranslations("Tasks"),
    getTranslations("Projects"),
    getAccess(),
  ]);
  const q = (sp.q ?? "")
    // "*" is a wildcard to the database API (like %), so it is dropped: a search is literal.
    .replaceAll("*", "")
    .trim()
    .slice(0, 80);
  const staff = access?.role === "owner" || access?.role === "admin";

  const supabase = await createClient();
  // Escape LIKE wildcards so the search is literal.
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [tasks, projects, clients] = q
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("id, title, status, projects(name)")
          .ilike("title", like)
          .order("updated_at", { ascending: false })
          .limit(LIMIT),
        supabase
          .from("projects")
          .select("id, name, status, clients(name)")
          .ilike("name", like)
          .order("name")
          .limit(LIMIT),
        staff
          ? supabase
              .from("clients")
              .select("id, name")
              .ilike("name", like)
              .order("name")
              .limit(LIMIT)
          : null,
      ])
    : [null, null, null];
  const taskRows = tasks ? (ok(tasks).data ?? []) : [];
  const projectRows = projects ? (ok(projects).data ?? []) : [];
  const clientRows = clients ? (ok(clients).data ?? []) : [];
  const none =
    q && !taskRows.length && !projectRows.length && !clientRows.length;
  const capped = [taskRows, projectRows, clientRows].some(
    (rows) => rows.length === LIMIT,
  );

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title={t("title")} sub={t("hint")} />
      <form role="search" className="flex gap-2">
        <Input
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          autoFocus={!q}
          className="h-10 rounded-full px-4"
        />
        <button
          type="submit"
          className={buttonVariants({ variant: "chrome", size: "pill" })}
        >
          {t("button")}
        </button>
      </form>

      {capped && (
        <p className="text-muted-foreground text-sm">
          {t("capped", { n: LIMIT })}
        </p>
      )}
      {none && (
        <p className="text-muted-foreground text-sm">{t("empty", { q })}</p>
      )}

      {taskRows.length > 0 && (
        <section className={card}>
          <h2 className="pb-1 font-semibold">
            {t("tasks")}{" "}
            <span className="text-muted-foreground font-normal">
              {taskRows.length}
            </span>
          </h2>
          <ul className="divide-y">
            {taskRows.map((x) => (
              <li key={x.id}>
                <Link href={`/tasks/${x.id}`} className={row}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      <bdi>{x.title}</bdi>
                    </span>
                    {x.projects?.name && (
                      <span className="text-muted-foreground block truncate text-xs">
                        <bdi>{x.projects.name}</bdi>
                      </span>
                    )}
                  </span>
                  <span className="bg-muted shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {tasksT(`statuses.${x.status}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {projectRows.length > 0 && (
        <section className={card}>
          <h2 className="pb-1 font-semibold">
            {t("projects")}{" "}
            <span className="text-muted-foreground font-normal">
              {projectRows.length}
            </span>
          </h2>
          <ul className="divide-y">
            {projectRows.map((x) => (
              <li key={x.id}>
                <Link href={`/projects/${x.id}`} className={row}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      <bdi>{x.name}</bdi>
                    </span>
                    {x.clients?.name && (
                      <span className="text-muted-foreground block truncate text-xs">
                        <bdi>{x.clients.name}</bdi>
                      </span>
                    )}
                  </span>
                  <span className="bg-muted shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {projectsT(`statuses.${x.status}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {clientRows.length > 0 && (
        <section className={card}>
          <h2 className="pb-1 font-semibold">
            {t("clients")}{" "}
            <span className="text-muted-foreground font-normal">
              {clientRows.length}
            </span>
          </h2>
          <ul className="divide-y">
            {clientRows.map((x) => (
              <li key={x.id}>
                <Link href={`/clients/${x.id}`} className={row}>
                  <Initials name={x.name} plain className="size-8 text-xs" />
                  <bdi className="min-w-0 flex-1 truncate font-medium">
                    {x.name}
                  </bdi>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
