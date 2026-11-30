import { Megaphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

/** The newest announcement, shown at the top of the dashboard (nothing when there is none). */
export async function LatestAnnouncement({ locale }: { locale: string }) {
  const supabase = await createClient();
  const [t, rows] = await Promise.all([
    getTranslations("Announcements"),
    supabase
      .from("announcements")
      .select("title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  const a = ok(rows).data?.[0];
  if (!a) return null;

  return (
    <section className="bg-card flex items-start gap-3 rounded-xl border p-4">
      <Megaphone className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-xs">
          {t("latest")} ·{" "}
          {new Date(a.created_at).toLocaleDateString(locale, {
            day: "numeric",
            month: "short",
            timeZone: "Africa/Cairo",
          })}
        </p>
        <p className="font-medium">{a.title}</p>
        {a.body && (
          <p className="text-muted-foreground line-clamp-2 text-sm">{a.body}</p>
        )}
      </div>
      <Link href="/announcements" className="shrink-0 text-sm hover:underline">
        {t("all")}
      </Link>
    </section>
  );
}
