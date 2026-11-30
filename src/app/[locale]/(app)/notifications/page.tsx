import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { markAllRead } from "./actions";
import { cn } from "@/lib/utils";
import { KNOWN_TYPES, TONE_DOT, TONE_TEXT, toneOf } from "./constants";

const KNOWN = KNOWN_TYPES;

export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const items = data ?? [];
  const unread = items.some((n) => !n.read_at);
  const when = (s: string) =>
    new Date(s).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title={t("title")}>
        {unread && (
          <form action={markAllRead}>
            <Button type="submit" variant="outline" size="pill">
              {t("markAll")}
            </Button>
          </form>
        )}
      </PageHeader>
      {items.length === 0 && (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
      {items.length > 0 && (
        <ul className="bg-card divide-y rounded-2xl border px-5">
          {items.map((n) => {
            const tone = toneOf(n.type);
            const inner = (
              <>
                <div className="flex items-center gap-2">
                  {!n.read_at && (
                    <i
                      className={cn(
                        "size-2 rounded-full",
                        tone ? TONE_DOT[tone] : "bg-primary",
                      )}
                      aria-label={t("unread")}
                    />
                  )}
                  <span
                    className={cn(
                      n.read_at ? "font-medium" : "font-semibold",
                      tone && TONE_TEXT[tone],
                    )}
                  >
                    {KNOWN.includes(n.type) ? t(`types.${n.type}`) : n.type}
                  </span>
                  <span className="text-muted-foreground ms-auto text-xs">
                    {when(n.created_at)}
                  </span>
                </div>
                {n.body && <p className="text-muted-foreground">{n.body}</p>}
              </>
            );
            const cls = "-mx-5 flex flex-col gap-1 px-5 py-3.5 text-sm";
            // Opening one marks it read, then goes to its page (notifications/[id]/route.ts).
            // A plain link: no prefetch, so showing the list never marks anything read.
            return (
              <li key={n.id}>
                <a
                  href={`/${locale}/notifications/${n.id}`}
                  className={`${cls} hover:bg-muted/40 transition-colors`}
                >
                  {inner}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
