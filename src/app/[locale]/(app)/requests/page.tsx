import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Anonymous, Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import { Joined } from "@/components/bidi";
import { today } from "../attendance/constants";
import { KINDS, STAFF_KINDS, STATUSES, isStaffKind } from "./constants";
import { StaffRequestForm } from "./staff-request-form";

/**
 * Everyone files their own employee requests here and sees them. Owners and admins see
 * every request (what RLS returns), employee requests and client requests / issues alike.
 */
export default async function RequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string; group?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Requests"),
    getAccess(),
    searchParams,
  ]);
  if (!access) return null;
  const staff = access.role !== "employee";
  const status = STATUSES.find((s) => s === sp.status);
  const group =
    staff && sp.group === "work"
      ? "work"
      : staff && sp.group === "staff"
        ? "staff"
        : null;

  const supabase = await createClient();
  let q = supabase
    .from("requests")
    .select(
      "id, title, kind, status, priority, created_at, created_by, assigned_to, starts_on, ends_on, clients(name), projects(name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) q = q.eq("status", status);
  if (group === "staff") q = q.in("kind", [...STAFF_KINDS]);
  if (group === "work") q = q.in("kind", [...KINDS]);
  const [rows, people] = await Promise.all([
    q,
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url")
      .limit(500),
  ]);
  const profiles = ok(people).data ?? [];
  const names = new Map(
    profiles.map((p) => [p.id, p.full_name || p.email || "—"]),
  );
  const photos = new Map(profiles.map((p) => [p.id, avatarUrl(p.avatar_url)]));
  const list = ok(rows).data ?? [];
  const date = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  const link = (next: { status?: string; group?: string | null }) => {
    const query = new URLSearchParams();
    const g = "group" in next ? next.group : group;
    const s = "status" in next ? next.status : status;
    if (g) query.set("group", g);
    if (s) query.set("status", s);
    const qs = query.toString();
    return qs ? `/requests?${qs}` : "/requests";
  };

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader
        title={staff ? t("title") : t("myTitle")}
        sub={staff ? t("sub") : t("mySub")}
      >
        {can(access, "manage_requests") && (
          <Link
            href="/requests/new"
            className={buttonVariants({ variant: "chrome", size: "pill" })}
          >
            <Plus aria-hidden />
            {t("add")}
          </Link>
        )}
      </PageHeader>

      {staff ? (
        // Staff file their own requests rarely: the form opens from a button and leaves the list on top.
        <details className="group">
          <summary className="border-input hover:bg-muted flex h-9 w-fit cursor-pointer list-none items-center rounded-full border px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
            {t("fileOpen")}
          </summary>
          <div className="pt-3">
            <StaffRequestForm today={today()} />
          </div>
        </details>
      ) : (
        <StaffRequestForm today={today()} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {staff && (
          <Segmented
            label={t("group")}
            items={[
              {
                key: "all",
                href: link({ group: null }),
                label: t("all"),
                active: !group,
              },
              {
                key: "staff",
                href: link({ group: "staff" }),
                label: t("staffGroup"),
                active: group === "staff",
              },
              {
                key: "work",
                href: link({ group: "work" }),
                label: t("workGroup"),
                active: group === "work",
              },
            ]}
          />
        )}
        <Segmented
          label={t("status")}
          items={[
            {
              key: "all",
              href: link({ status: undefined }),
              label: t("all"),
              active: !status,
            },
            ...STATUSES.map((s) => ({
              key: s,
              href: link({ status: s }),
              // "All" mixes both kinds, whose statuses share values but not names.
              label: t(
                !staff || group === "staff"
                  ? `staffStatuses.${s}`
                  : group === "work"
                    ? `statuses.${s}`
                    : `mixedStatuses.${s}`,
              ),
              active: status === s,
            })),
          ]}
        />
      </div>

      {list.length === 0 && (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
      {list.length > 0 && (
        <ul className="bg-card divide-y rounded-2xl border px-5">
          {list.map((r) => {
            const employee = isStaffKind(r.kind);
            const who = employee
              ? r.kind === "complaint"
                ? t("anonymous")
                : names.get(r.created_by ?? "")
              : null;
            const meta = employee
              ? [
                  staff ? who : null,
                  r.starts_on && r.ends_on
                    ? `${date(r.starts_on)} – ${date(r.ends_on)}`
                    : null,
                ]
              : [
                  r.clients?.name,
                  r.projects?.name,
                  r.assigned_to ? names.get(r.assigned_to) : null,
                ];
            return (
              <li key={r.id}>
                <Link
                  href={`/requests/${r.id}`}
                  className="hover:bg-muted/40 -mx-5 flex items-center gap-3 px-5 py-3.5 text-sm transition-colors"
                >
                  {staff && r.kind === "complaint" ? (
                    <Anonymous className="size-9" />
                  ) : staff && who ? (
                    <Initials
                      name={who}
                      src={photos.get(r.created_by ?? "")}
                      className="size-9 text-sm"
                    />
                  ) : (
                    <Initials
                      name={t(`kinds.${r.kind}`)}
                      plain
                      className="size-9 text-sm"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.title}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      <Joined
                        parts={[
                          t(`kinds.${r.kind}`),
                          !employee && t(`priorities.${r.priority}`),
                          ...meta,
                        ]}
                      />
                    </span>
                  </span>
                  <span className="bg-muted shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {t(
                      employee
                        ? `staffStatuses.${r.status}`
                        : `statuses.${r.status}`,
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
