import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  FileText,
  FolderKanban,
  FolderOpen,
  Images,
  PackageCheck,
  Palette,
  Rocket,
  Target,
  type LucideIcon,
} from "lucide-react";
import { ClientLinks } from "@/components/client-links";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { Joined } from "@/components/bidi";
import { UUID } from "../../tasks/constants";
import { CountUp } from "../../dashboard/count-up";
import { colorOf, fillOf } from "../../projects/constants";
import {
  addAsset,
  addDeliverable,
  deleteAsset,
  deleteDeliverable,
  setDeliverableStatus,
} from "./actions";
import { ASSET_KINDS, DELIVERABLE_STATUSES } from "./constants";

const sel = "border-input bg-transparent h-9 rounded-full border px-3 text-sm";
const field = "h-9 rounded-full px-3.5";
const card = "bg-card flex flex-col gap-3 rounded-2xl border p-5";
const tile = "bg-card flex flex-col gap-2 rounded-2xl border p-4";
const KIND_ICON: Record<(typeof ASSET_KINDS)[number], LucideIcon> = {
  brief: FileText,
  branding: Palette,
  previous_work: Images,
};

/**
 * One client: contact (staff only), brief, branding and previous work, then every project with
 * its deliverables. The blocks rise in one after another and the numbers count up (globals.css
 * .enter / .count-now), CSS only.
 */
export default async function ClientPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [
    { data: client },
    contact,
    { data: assets },
    { data: projects },
    t,
    projectsT,
    access,
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, drive_url, strategy_url, branding_url")
      .eq("id", id)
      .maybeSingle(),
    // Owners and admins only: RLS returns nothing to an employee.
    supabase
      .from("client_private")
      .select("contact_name, contact_phone, notes")
      .eq("client_id", id)
      .maybeSingle(),
    supabase
      .from("client_assets")
      .select("id, kind, title, url")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("projects")
      .select(
        "id, name, status, kind, color, drive_url, deliverables(id, title, status, due_date)",
      )
      .eq("client_id", id)
      .order("name")
      // a stable order, so a saved deliverable stays in its place
      .order("created_at", { referencedTable: "deliverables" })
      .limit(100),
    getTranslations("ClientPage"),
    getTranslations("Projects"),
    getAccess(),
  ]);
  if (!client) notFound();
  const details = ok(contact).data;
  const editClient = can(access, "manage_clients");
  const editWork = can(access, "manage_projects");
  const list = projects ?? [];
  const deliverables = list.flatMap((p) => p.deliverables);
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const tiles = [
    { label: t("projects"), n: String(list.length), icon: FolderKanban },
    {
      label: t("active"),
      n: String(list.filter((p) => p.status === "active").length),
      icon: Rocket,
    },
    {
      label: t("delivered"),
      n: String(deliverables.filter((d) => d.status === "done").length),
      icon: PackageCheck,
    },
  ];
  // Entrance order of each block (globals.css .enter reads --i).
  let order = 0;
  const enter = () => ({ "--i": order++ }) as React.CSSProperties;

  return (
    <div className="count-now flex max-w-5xl flex-col gap-5">
      {/* The initials sit beside the header, not inside the title, so the heading is the name alone. */}
      <div className="enter flex items-start gap-3" style={enter()}>
        <Initials
          name={client.name}
          plain
          className="mt-0.5 size-10 shrink-0 text-sm"
        />
        <div className="min-w-0 flex-1">
          <PageHeader
            title={<bdi>{client.name}</bdi>}
            sub={
              details &&
              (details.contact_name || details.contact_phone ? (
                <Joined parts={[details.contact_name, details.contact_phone]} />
              ) : (
                "—"
              ))
            }
          >
            <ClientLinks
              links={[
                {
                  href: client.strategy_url,
                  label: t("openStrategy"),
                  icon: Target,
                },
                {
                  href: client.branding_url,
                  label: t("openBranding"),
                  icon: Palette,
                },
                {
                  href: client.drive_url,
                  label: t("openDrive"),
                  icon: FolderOpen,
                },
              ]}
            />
            {editClient && (
              <Link
                href={`/clients/${client.id}/edit`}
                className={buttonVariants({ variant: "outline", size: "pill" })}
              >
                {t("edit")}
              </Link>
            )}
          </PageHeader>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {tiles.map((x) => (
          <div key={x.label} className={cn(tile, "enter")} style={enter()}>
            <span className="text-muted-foreground flex items-start justify-between gap-2 text-xs">
              {x.label}
              <x.icon aria-hidden className="size-4 shrink-0" />
            </span>
            <span className="text-3xl font-semibold tracking-tight tabular-nums">
              <CountUp value={x.n} />
            </span>
          </div>
        ))}
      </div>

      {details?.notes && (
        <section className={cn(card, "enter")} style={enter()}>
          <h2 className="font-semibold">{t("notes")}</h2>
          <p className="text-sm whitespace-pre-wrap">{details.notes}</p>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {ASSET_KINDS.map((kind) => {
          const items = (assets ?? []).filter((a) => a.kind === kind);
          const Icon = KIND_ICON[kind];
          return (
            <section key={kind} className={cn(card, "enter")} style={enter()}>
              <h2 className="flex items-center gap-2 font-semibold">
                <span className="bg-muted grid size-8 place-items-center rounded-xl">
                  <Icon aria-hidden className="size-4" />
                </span>
                {t(`kinds.${kind}`)}
                <span className="text-muted-foreground text-sm font-normal">
                  {items.length}
                </span>
              </h2>
              {items.length === 0 && (
                <p className="text-muted-foreground text-sm">{t("none")}</p>
              )}
              {items.length > 0 && (
                <ul className="-mx-2 flex flex-col">
                  {items.map((a) => (
                    <li
                      key={a.id}
                      className="hover:bg-muted/40 flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm transition-colors"
                    >
                      <a
                        href={a.url ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-1.5 underline-offset-4 hover:underline"
                      >
                        <bdi className="truncate">{a.title}</bdi>
                        <ArrowUpRight
                          aria-hidden
                          className="text-muted-foreground size-3.5 shrink-0 rtl:-scale-x-100"
                        />
                      </a>
                      {editClient && (
                        <form action={deleteAsset}>
                          <input type="hidden" name="id" value={a.id} />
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
          );
        })}
      </div>
      {editClient && (
        <form
          action={addAsset}
          className={cn(card, "enter flex-row flex-wrap items-center gap-2")}
          style={enter()}
        >
          <input type="hidden" name="client_id" value={client.id} />
          <select name="kind" className={sel} aria-label={t("kind")}>
            {ASSET_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </select>
          <Input
            name="title"
            required
            maxLength={120}
            placeholder={t("assetTitle")}
            aria-label={t("assetTitle")}
            className={`${field} min-w-40 flex-1`}
          />
          <Input
            name="url"
            type="url"
            required
            maxLength={500}
            placeholder="https://"
            dir="ltr"
            className={`${field} min-w-48 flex-1`}
          />
          <Button type="submit" variant="chrome" size="pill">
            {t("add")}
          </Button>
        </form>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="enter text-lg font-semibold" style={enter()}>
          {t("deliverables")}
        </h2>
        {list.length === 0 && (
          <p className="text-muted-foreground text-sm">{t("noProjects")}</p>
        )}
        {list.map((p) => {
          const color = colorOf(p.id, p.color);
          const doneCount = p.deliverables.filter(
            (d) => d.status === "done",
          ).length;
          return (
            <div
              key={p.id}
              className={cn(card, "enter relative overflow-hidden")}
              style={enter()}
            >
              {/* The project's colour as a thin edge, as on its own page. */}
              <span
                aria-hidden
                className="absolute inset-y-0 start-0 w-1"
                style={{ background: fillOf(color) }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/projects/${p.id}`}
                  className="group me-auto flex min-w-0 items-center gap-1.5 font-semibold"
                >
                  <bdi className="truncate group-hover:underline">{p.name}</bdi>
                  <ArrowUpRight
                    aria-hidden
                    className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100"
                  />
                </Link>
                {p.kind && (
                  <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs font-medium">
                    <bdi>{p.kind}</bdi>
                  </span>
                )}
                <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium">
                  {projectsT(`statuses.${p.status}`)}
                </span>
                {p.drive_url && (
                  <a
                    href={p.drive_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "pill-sm",
                    })}
                  >
                    <FolderOpen aria-hidden />
                    {t("openDrive")}
                  </a>
                )}
              </div>
              {p.deliverables.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                    <div
                      className="grow-in bg-foreground/80 h-full rounded-full"
                      style={{
                        width: `${Math.round((doneCount / p.deliverables.length) * 100)}%`,
                      }}
                    />
                  </div>
                  <span
                    dir="ltr"
                    className="text-muted-foreground shrink-0 text-xs tabular-nums"
                  >
                    {doneCount} / {p.deliverables.length}
                  </span>
                </div>
              )}
              {p.deliverables.length === 0 && (
                <p className="text-muted-foreground text-sm">{t("none")}</p>
              )}
              {p.deliverables.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center gap-3 border-t pt-2.5 text-sm"
                >
                  <span className="me-auto">
                    {d.title}
                    {d.due_date && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {day(d.due_date)}
                      </span>
                    )}
                  </span>
                  {editWork ? (
                    <form action={setDeliverableStatus} className="flex gap-2">
                      <input type="hidden" name="id" value={d.id} />
                      <select
                        name="status"
                        defaultValue={d.status}
                        className={sel}
                        aria-label={t("status")}
                      >
                        {DELIVERABLE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {t(`statuses.${s}`)}
                          </option>
                        ))}
                      </select>
                      <Button type="submit" variant="outline" size="pill-sm">
                        {t("save")}
                      </Button>
                    </form>
                  ) : (
                    <span>{t(`statuses.${d.status}`)}</span>
                  )}
                  {editWork && (
                    <form action={deleteDeliverable}>
                      <input type="hidden" name="id" value={d.id} />
                      <Button type="submit" variant="ghost" size="pill-sm">
                        {t("delete")}
                      </Button>
                    </form>
                  )}
                </div>
              ))}
              {editWork && (
                <form
                  action={addDeliverable}
                  className="flex flex-wrap items-center gap-2 border-t pt-3"
                >
                  <input type="hidden" name="project_id" value={p.id} />
                  <Input
                    name="title"
                    required
                    maxLength={160}
                    placeholder={t("deliverableTitle")}
                    aria-label={t("deliverableTitle")}
                    className={`${field} min-w-40 flex-1`}
                  />
                  <Input
                    name="due_date"
                    type="date"
                    dir="ltr"
                    aria-label={t("dueDate")}
                    className={`${field} w-40`}
                  />
                  <Button type="submit" variant="outline" size="pill">
                    {t("add")}
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
