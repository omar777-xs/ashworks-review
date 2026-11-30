import { getTranslations } from "next-intl/server";
import { Initials } from "@/components/initials";
import { Place } from "@/components/medal";
import { Link } from "@/i18n/navigation";
import { avatarUrl } from "@/lib/avatar";
import { ok } from "@/lib/db";
import { getScoreBoard, points, rankName } from "@/lib/score";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** Everyone ordered by all-time points, with the team average on top. Staff can open each person's page. */
export async function Leaderboard({
  locale,
  meId,
  staff,
}: {
  locale: string;
  meId: string;
  staff: boolean;
}) {
  const supabase = await createClient();
  const [t, board, faces] = await Promise.all([
    getTranslations("Score"),
    getScoreBoard(),
    supabase.from("profiles").select("id, avatar_url").limit(500),
  ]);
  const photos = new Map(
    (ok(faces).data ?? []).map((f) => [f.id, avatarUrl(f.avatar_url)]),
  );
  const average = board.length
    ? board.reduce((sum, r) => sum + Number(r.total), 0) / board.length
    : 0;

  return (
    <section className="bg-card flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{t("ranking")}</h2>
        <span className="text-muted-foreground text-xs">
          {t("teamAverage", { n: points(average, locale) })}
        </span>
      </div>
      {board.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("noEvents")}</p>
      )}
      <ol className="flex flex-col gap-1">
        {board.map((r, i) => {
          const name = r.full_name || "—";
          return (
            <li
              key={r.profile_id}
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm",
                r.profile_id === meId && "bg-accent",
              )}
            >
              <Place n={i + 1} />
              <Initials
                name={name}
                src={photos.get(r.profile_id)}
                className="size-7 text-xs"
              />
              <span className="min-w-0 flex-1 truncate">
                {staff ? (
                  <Link
                    href={`/teams/people/${r.profile_id}`}
                    className="hover:underline"
                  >
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </span>
              <span className="text-muted-foreground shrink-0 text-xs">
                {rankName(r, locale)}
              </span>
              <span className="w-12 shrink-0 text-end font-medium tabular-nums">
                {points(r.total, locale)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
