import { redirect } from "next/navigation";
import { MoreHorizontal, Plus, X } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";
import { AddAccount } from "./add-account";
import { TempPassword } from "./temp-password";
import { DeviceList, type Device } from "@/components/device-list";
import { ScoreSettings } from "./score-settings";
import { AuditLog } from "./audit-log";
import { Backups } from "./backups";
import { renameUser, saveUser } from "./actions";
import { PERMISSIONS, ROLES } from "./constants";

const card = "bg-card flex flex-col gap-2 rounded-2xl border p-5";
const pillSummary =
  "flex w-fit cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden";

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ e?: string; section?: string; month?: string }>;
}) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const [t, roles, addT, access] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Roles"),
    getTranslations("Settings.add"),
    getAccess(),
  ]);
  // Owners manage everyone here; admins with manage_users add accounts and rename people
  // (not owners, and not their roles or permissions).
  if (!can(access, "manage_users")) redirect(`/${locale}`);
  const owner = access?.role === "owner";
  // Points & ranks, the log and backups are the owners'; anyone else always lands on Users.
  const section =
    owner &&
    (sp.section === "score" || sp.section === "log" || sp.section === "backups")
      ? sp.section
      : "users";

  const supabase = await createClient();
  const [people, perms, devices] =
    section === "users"
      ? await Promise.all([
          supabase
            .from("profiles")
            .select("id, full_name, email, role, is_active, avatar_url")
            .order("full_name")
            .limit(200),
          owner
            ? supabase
                .from("admin_permissions")
                .select("profile_id, permission")
                .limit(2000)
            : null,
          owner
            ? supabase
                .from("user_devices")
                .select("id, profile_id, label, last_seen_at")
                .order("created_at")
                .limit(1000)
            : null,
        ])
      : [null, null, null];
  const devicesOf = new Map<string, Device[]>();
  for (const d of (devices && ok(devices).data) ?? [])
    devicesOf.set(d.profile_id, [...(devicesOf.get(d.profile_id) ?? []), d]);
  const granted = new Map<string, Set<string>>();
  for (const p of (perms && ok(perms).data) ?? [])
    granted.set(
      p.profile_id,
      (granted.get(p.profile_id) ?? new Set()).add(p.permission),
    );

  const sections = owner
    ? (["users", "score", "log", "backups"] as const)
    : (["users"] as const);
  const field =
    "border-input bg-transparent h-9 rounded-full border px-3 text-sm";

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader title={t("title")} sub={t("hint")} />

      <div className="grid items-start gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label={t("title")}
          className="bg-card flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-2xl border p-1.5 md:flex-col"
        >
          {sections.map((s) => (
            <Link
              key={s}
              href={s === "users" ? "/settings" : `/settings?section=${s}`}
              aria-current={s === section ? "page" : undefined}
              className={cn(
                "flex h-10 shrink-0 items-center rounded-xl px-3.5 text-sm font-medium transition-colors",
                s === section
                  ? "bg-foreground/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`sections.${s}`)}
            </Link>
          ))}
        </nav>

        {section === "score" ? (
          <ScoreSettings locale={locale} rankError={sp.e === "rank"} />
        ) : section === "log" ? (
          <AuditLog locale={locale} />
        ) : section === "backups" ? (
          <Backups locale={locale} month={sp.month} />
        ) : (
          <section className={card}>
            <details className="group">
              <summary
                className={cn(
                  pillSummary,
                  "chrome-fill h-9 rounded-full px-4 text-sm font-semibold shadow-sm hover:brightness-110",
                )}
              >
                <Plus aria-hidden className="size-4" />
                {addT("open")}
              </summary>
              <AddAccount
                roles={owner ? [...ROLES] : ROLES.filter((r) => r !== "owner")}
              />
            </details>

            {!owner && (
              <p className="text-muted-foreground pt-2 text-sm">
                {t("ownerOnly")}
              </p>
            )}
            {
              <ul className="divide-y">
                {people &&
                  ok(people).data?.map((p) => {
                    const self = p.id === access?.userId;
                    return (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm"
                      >
                        <Initials
                          name={p.full_name}
                          src={avatarUrl(p.avatar_url)}
                          className="size-9 text-sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {p.full_name}
                            {self && (
                              <span className="text-muted-foreground font-normal">
                                {" "}
                                ({t("you")})
                              </span>
                            )}
                          </p>
                          <p
                            dir="ltr"
                            className="text-muted-foreground truncate text-start text-xs"
                          >
                            {p.email}
                          </p>
                        </div>
                        {!p.is_active && (
                          <span className="text-muted-foreground rounded-full border px-2 py-0.5 text-xs">
                            {t("inactive")}
                          </span>
                        )}
                        <span className="text-muted-foreground">
                          {roles(p.role)}
                        </span>
                        {/* No editor on your own row (an owner cannot demote or deactivate themself),
                            and admins cannot edit owners. */}
                        {!self && (owner || p.role !== "owner") && (
                          <details className="group open:order-last open:flex open:basis-full open:flex-col open:gap-2">
                            <summary
                              aria-label={t("edit", { name: p.full_name })}
                              className={cn(
                                pillSummary,
                                "hover:bg-muted text-muted-foreground size-9 justify-center rounded-full group-open:self-end",
                              )}
                            >
                              <MoreHorizontal
                                aria-hidden
                                className="size-4 group-open:hidden"
                              />
                              <X
                                aria-hidden
                                className="hidden size-4 group-open:block"
                              />
                            </summary>
                            <div className="bg-muted/40 flex flex-col gap-3 rounded-xl border p-4">
                              {!owner ? (
                                // Admins: the name only.
                                <form
                                  action={renameUser}
                                  className="flex flex-wrap items-center gap-3"
                                >
                                  <input type="hidden" name="id" value={p.id} />
                                  <Input
                                    name="full_name"
                                    defaultValue={p.full_name}
                                    required
                                    maxLength={80}
                                    aria-label={t("name")}
                                    className="h-9 max-w-64 rounded-full px-3.5"
                                  />
                                  <Button
                                    type="submit"
                                    variant="outline"
                                    size="pill"
                                  >
                                    {t("save")}
                                  </Button>
                                </form>
                              ) : (
                                <>
                                  <form
                                    action={saveUser}
                                    className="flex flex-col gap-3"
                                  >
                                    <input
                                      type="hidden"
                                      name="id"
                                      value={p.id}
                                    />
                                    <div className="flex flex-wrap items-center gap-3">
                                      <Input
                                        name="full_name"
                                        defaultValue={p.full_name}
                                        required
                                        maxLength={80}
                                        aria-label={t("name")}
                                        className="h-9 max-w-64 rounded-full px-3.5"
                                      />
                                      <select
                                        name="role"
                                        defaultValue={p.role}
                                        className={field}
                                        aria-label={t("role")}
                                      >
                                        {ROLES.map((r) => (
                                          <option key={r} value={r}>
                                            {roles(r)}
                                          </option>
                                        ))}
                                      </select>
                                      <label className="flex items-center gap-2">
                                        <input
                                          type="checkbox"
                                          name="active"
                                          defaultChecked={p.is_active}
                                        />
                                        {t("active")}
                                      </label>
                                    </div>
                                    <fieldset className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                                      <legend className="text-muted-foreground mb-1 text-xs">
                                        {t("permissions")}
                                      </legend>
                                      {PERMISSIONS.map((k) => (
                                        <label
                                          key={k}
                                          className="flex items-center gap-2"
                                        >
                                          <input
                                            type="checkbox"
                                            name="permissions"
                                            value={k}
                                            defaultChecked={granted
                                              .get(p.id)
                                              ?.has(k)}
                                          />
                                          {t(`perm.${k}`)}
                                        </label>
                                      ))}
                                    </fieldset>
                                    <Button
                                      type="submit"
                                      variant="outline"
                                      size="pill"
                                      className="self-start"
                                    >
                                      {t("save")}
                                    </Button>
                                  </form>
                                  <TempPassword profileId={p.id} />
                                  <div className="flex flex-col gap-2 border-t pt-3">
                                    <p className="text-sm font-medium">
                                      {t("devices")}
                                    </p>
                                    <DeviceList
                                      devices={devicesOf.get(p.id) ?? []}
                                      locale={locale}
                                    />
                                  </div>
                                </>
                              )}
                            </div>
                          </details>
                        )}
                      </li>
                    );
                  })}
              </ul>
            }
          </section>
        )}
      </div>
    </div>
  );
}
