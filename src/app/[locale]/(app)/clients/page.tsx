import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Phone, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { ClientsSkeleton } from "./skeleton";

const PAGE_SIZE = 20;
const th =
  "px-4 py-3 text-start text-[0.7rem] font-medium tracking-wider uppercase";
const td = "px-4 py-3";

export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Clients"),
    getAccess(),
    searchParams,
  ]);
  // The list shows contact details: owners and admins only. Employees open a client from their project.
  if (access?.role !== "owner" && access?.role !== "admin")
    redirect(`/${locale}/projects`);
  const manage = can(access, "manage_clients");
  const q = (sp.q ?? "")
    // "*" is a wildcard to the database API (like %), so it is dropped: a search is literal.
    .replaceAll("*", "")
    .trim()
    .slice(0, 80);

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader title={t("title")} sub={t("sub")}>
        {manage && (
          <Link
            href="/clients/new"
            className={buttonVariants({ variant: "chrome", size: "pill" })}
          >
            <Plus aria-hidden />
            {t("add")}
          </Link>
        )}
      </PageHeader>
      <form className="flex max-w-md gap-2">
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
      <Suspense key={`${q}-${sp.page}`} fallback={<ClientsSkeleton />}>
        <ClientsTable page={sp.page} q={q} manage={manage} />
      </Suspense>
    </div>
  );
}

async function ClientsTable({
  page,
  q,
  manage,
}: {
  page?: string;
  q: string;
  manage: boolean;
}) {
  const t = await getTranslations("Clients");
  const current = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);
  const from = (current - 1) * PAGE_SIZE;

  const supabase = await createClient();
  let query = supabase
    .from("clients")
    .select(
      "id, name, client_private(contact_name, contact_phone), active:projects(count)",
      { count: "exact" },
    )
    // Count only the projects still running (RLS applies to the count too).
    .eq("active.status", "active")
    .order("name")
    .range(from, from + PAGE_SIZE - 1);
  // Escape LIKE wildcards so the search is literal.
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
  const href = (p: number) => ({
    pathname: "/clients" as const,
    query: { ...(q ? { q } : {}), page: String(p) },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-card relative overflow-x-auto rounded-2xl border">
        <table className="stack-table w-full min-w-[36rem] text-sm">
          <thead className="text-muted-foreground border-b">
            <tr>
              <th className={th}>{t("name")}</th>
              <th className={th}>{t("activeProjects")}</th>
              <th className={th}>{t("contact")}</th>
              {manage && (
                <th className={th}>
                  <span className="sr-only">{t("edit")}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => {
              const active = c.active[0]?.count ?? 0;
              return (
                // The whole row opens the client (the name's link covers it); rows rise in one
                // after another (globals.css .enter-fade).
                <tr
                  key={c.id}
                  className="enter-fade hover:bg-muted/40 relative border-b transition-colors last:border-0"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <td className={td}>
                    <Link
                      href={`/clients/${c.id}`}
                      className="flex items-center gap-3 font-medium after:absolute after:inset-0 hover:underline"
                    >
                      <Initials
                        name={c.name}
                        plain
                        className="size-9 text-xs"
                      />
                      <bdi>{c.name}</bdi>
                    </Link>
                  </td>
                  <td data-label={t("activeProjects")} className={td}>
                    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums">
                      <i
                        aria-hidden
                        className={`size-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
                      />
                      {active}
                    </span>
                  </td>
                  <td data-label={t("contact")} className={td}>
                    {c.client_private?.contact_name ?? "—"}
                    {c.client_private?.contact_phone && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <Phone aria-hidden className="size-3" />
                        <bdi dir="ltr">{c.client_private.contact_phone}</bdi>
                      </span>
                    )}
                  </td>
                  {manage && (
                    <td className={`${td} text-end`}>
                      <Link
                        href={`/clients/${c.id}/edit`}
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
              );
            })}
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
