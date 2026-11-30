import { getTranslations } from "next-intl/server";
import { CircleCheck, CircleX, Download } from "lucide-react";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { REPO_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import {
  cairoInstant,
  isMonth,
  monthRange,
  today,
} from "../attendance/constants";

// Every run of the nightly backup, on GitHub (the files are downloaded there).
const ALL_RUNS = `${REPO_URL}/actions/workflows/backup.yml`;

/**
 * Owners only (RLS returns nothing to anyone else): each night's backup, written by the backup
 * workflow (migration backup_runs). The last one on top, then the chosen month day by day, each
 * with a link to download it from GitHub. Every backup holds all the data up to its day.
 */
export async function Backups({
  locale,
  month: asked,
}: {
  locale: string;
  month: string | undefined;
}) {
  const month = isMonth(asked) ? asked : today().slice(0, 7);
  const { from, to } = monthRange(month);
  const supabase = await createClient();
  const [t, last, runs] = await Promise.all([
    getTranslations("Settings.backups"),
    supabase
      .from("backup_runs")
      .select("ran_at, ok")
      .order("ran_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("backup_runs")
      .select("id, ran_at, ok, run_url, size_bytes")
      .gte("ran_at", cairoInstant(from, "00:00"))
      .lt("ran_at", cairoInstant(to, "00:00"))
      .order("ran_at", { ascending: false })
      .limit(100),
  ]);
  const latest = ok(last).data;
  const rows = ok(runs).data ?? [];
  const lastOfMonth = rows.find((r) => r.ok);
  const when = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleString(locale, { ...opts, timeZone: "Africa/Cairo" });
  const size = (bytes: number | null) =>
    bytes === null ? "" : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

  return (
    <section className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">{t("title")}</h2>
        <p
          className={cn(
            "flex items-center gap-2 text-sm",
            latest && !latest.ok && "text-destructive",
          )}
        >
          {latest ? (
            <>
              {latest.ok ? (
                <CircleCheck aria-hidden className="size-4 text-emerald-500" />
              ) : (
                <CircleX aria-hidden className="size-4" />
              )}
              {t(latest.ok ? "lastOk" : "lastFailed", {
                when: when(latest.ran_at, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })}
            </>
          ) : (
            t("none")
          )}
        </p>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form className="flex gap-2">
          <input type="hidden" name="section" value="backups" />
          <Input
            type="month"
            name="month"
            defaultValue={month}
            dir="ltr"
            aria-label={t("month")}
            className="h-9 w-44 rounded-full px-3.5"
          />
          <button
            type="submit"
            className={buttonVariants({ variant: "outline", size: "pill" })}
          >
            {t("show")}
          </button>
        </form>
        {lastOfMonth && (
          <a
            href={lastOfMonth.run_url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "chrome", size: "pill" })}
          >
            <Download aria-hidden />
            {t("lastOfMonth")}
          </a>
        )}
        <a
          href={ALL_RUNS}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground ms-auto text-sm hover:underline"
        >
          {t("all")}
        </a>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("emptyMonth")}</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
            >
              {r.ok ? (
                <CircleCheck
                  aria-label={t("okLabel")}
                  className="size-4 shrink-0 text-emerald-500"
                />
              ) : (
                <CircleX
                  aria-label={t("failedLabel")}
                  className="text-destructive size-4 shrink-0"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="font-medium">
                  {when(r.ran_at, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {" · "}
                  {when(r.ran_at, { hour: "2-digit", minute: "2-digit" })}
                  {r.size_bytes !== null && ` · ${size(r.size_bytes)}`}
                </span>
              </span>
              {r.ok && (
                <a
                  href={r.run_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "outline",
                    size: "pill-sm",
                  })}
                >
                  <Download aria-hidden />
                  {t("download")}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
