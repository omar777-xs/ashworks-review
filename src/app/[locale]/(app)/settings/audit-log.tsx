import { getTranslations } from "next-intl/server";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";

type Detail = { [key: string]: string | number | null };

/** Owners only (RLS returns nothing to anyone else): the latest sensitive changes, newest first. */
export async function AuditLog({ locale }: { locale: string }) {
  const supabase = await createClient();
  const [t, roles, rules, log] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Roles"),
    getTranslations("Score.settings.rule"),
    supabase
      .from("audit_log")
      .select(
        "id, at, action, subject, detail, profiles(full_name, avatar_url)",
      )
      .order("at", { ascending: false })
      .limit(200),
  ]);
  const rows = ok(log).data ?? [];
  const when = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Cairo",
    });
  const known = (key: string) => (t.has(key) ? t(key) : null);
  // from → to, pointing the way the text reads
  const arrow = locale === "ar" ? " ← " : " → ";

  /** What the entry is about: a rule's label, a rank or type name in the page's language, or a name. */
  const subjectOf = (action: string, subject: string | null, d: Detail) => {
    if (action === "score_rule_changed" && subject && rules.has(subject))
      return rules(subject);
    if (locale === "en" && d.en) return String(d.en);
    return subject;
  };

  /** The extra facts of an entry, in words (null when there are none). */
  const extraOf = (action: string, subject: string | null, d: Detail) => {
    switch (action) {
      case "role_changed":
        return `${roles(String(d.from))}${arrow}${roles(String(d.to))}`;
      case "account_created":
        return `${d.email} · ${roles(String(d.role))}`;
      case "account_renamed":
        return `${d.from}${arrow}${subject}`;
      case "permission_granted":
      case "permission_revoked":
        return known(`perm.${d.permission}`);
      case "deduction_added":
      case "deduction_deleted":
        return [d.amount, d.date, d.reason].filter(Boolean).join(" · ");
      case "score_rule_changed":
        return `${d.from}${arrow}${d.to}`;
      default:
        return null;
    }
  };

  return (
    <section className="bg-card flex flex-col gap-2 rounded-2xl border p-5">
      <div>
        <h2 className="font-semibold">{t("log.title")}</h2>
        <p className="text-muted-foreground text-sm">{t("log.hint")}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-muted-foreground py-2 text-sm">{t("log.empty")}</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r) => {
            const who = r.profiles?.full_name || t("log.system");
            const s = subjectOf(r.action, r.subject, r.detail);
            const extra = extraOf(r.action, r.subject, r.detail);
            return (
              <li key={r.id} className="flex items-start gap-3 py-3 text-sm">
                <Initials
                  name={who}
                  src={avatarUrl(r.profiles?.avatar_url)}
                  className="size-8 text-xs"
                />
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="font-medium">{who}</span>{" "}
                    {known(`log.actions.${r.action}`) ?? r.action}
                    {s && <span className="font-medium"> · {s}</span>}
                  </p>
                  {extra && (
                    <p className="text-muted-foreground text-xs">{extra}</p>
                  )}
                </div>
                <time
                  dateTime={r.at}
                  className="text-muted-foreground shrink-0 text-xs"
                >
                  {when(r.at)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
