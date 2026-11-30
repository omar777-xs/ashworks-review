import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ok } from "@/lib/db";
import {
  getScoreBoard,
  nextRankName,
  points,
  progressToNext,
  rankName,
} from "@/lib/score";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** The person's rank, total, progress to the next rank, and the last ten things that moved their points. */
export async function ScoreSection({
  userId,
  locale,
}: {
  userId: string;
  locale: string;
}) {
  const supabase = await createClient();
  const [t, attT, board, events] = await Promise.all([
    getTranslations("Score"),
    getTranslations("Attendance"),
    getScoreBoard(),
    supabase
      .from("score_events")
      .select(
        "id, kind, points, created_at, tasks(id, title), attendance(work_date, status, excused)",
      )
      .eq("profile_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const me = board.find((r) => r.profile_id === userId);
  const place = me ? board.indexOf(me) + 1 : null;
  const next = me && nextRankName(me, locale);
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "Africa/Cairo",
    });

  return (
    <section className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-sm">{t("rank")}</p>
          <p className="text-2xl font-semibold">{rankName(me, locale)}</p>
        </div>
        <div className="text-end">
          <p className="text-muted-foreground text-sm">{t("total")}</p>
          <p className="text-2xl font-semibold tabular-nums">
            {points(me?.total, locale)}
          </p>
        </div>
      </div>
      {me && (
        <div className="flex flex-col gap-1.5">
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="chrome-fill h-full rounded-full"
              style={{ width: `${progressToNext(me)}%` }}
            />
          </div>
          <p className="text-muted-foreground text-xs">
            {next && me.next_min !== null
              ? t("toNext", {
                  n: points(me.next_min - me.total, locale),
                  rank: next,
                })
              : t("topRank")}
            {place && ` · ${t("place", { n: place, of: board.length })}`}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t("recent")}</h3>
        {(ok(events).data ?? []).length === 0 && (
          <p className="text-muted-foreground text-sm">{t("noEvents")}</p>
        )}
        <ul className="flex flex-col gap-1.5 text-sm">
          {ok(events).data?.map((e) => (
            <li key={e.id} className="flex items-center gap-3">
              <span
                dir="ltr"
                className={cn(
                  "w-14 shrink-0 font-medium tabular-nums",
                  e.points < 0 ? "text-destructive" : "",
                )}
              >
                {e.points > 0 ? "+" : ""}
                {points(e.points, locale)}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {e.kind === "attendance" && e.attendance ? (
                  t("attendance", {
                    status: attT(`statuses.${e.attendance.status}`),
                    excused: e.attendance.excused ? t("withExcuse") : "",
                  })
                ) : e.tasks ? (
                  <>
                    {t(e.kind === "task_late" ? "late" : "task")}{" "}
                    <Link href={`/tasks/${e.tasks.id}`} className="underline">
                      {e.tasks.title}
                    </Link>
                  </>
                ) : (
                  t(e.kind === "task_late" ? "late" : "task")
                )}
              </span>
              <span className="text-muted-foreground shrink-0 text-xs">
                {day(e.created_at)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
