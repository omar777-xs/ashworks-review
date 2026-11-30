import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** Employees: their team's open, overdue and done-this-month tasks (public.team_numbers()). */
export async function TeamNumbers() {
  const supabase = await createClient();
  const [t, res] = await Promise.all([
    getTranslations("Dashboard.team"),
    supabase.rpc("team_numbers"),
  ]);
  const teams = ok(res).data ?? [];
  if (teams.length === 0) return null;

  return (
    <section className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{t("title")}</h2>
        <Link
          href="/team"
          className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
        >
          {t("open")}
          <ArrowLeft aria-hidden className="size-3.5 ltr:rotate-180" />
        </Link>
      </div>
      {teams.map((team) => (
        <div key={team.team_id} className="flex flex-col gap-2">
          {teams.length > 1 && (
            <p className="text-muted-foreground text-xs">
              <bdi>{team.team_name}</bdi>
            </p>
          )}
          <dl className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ["openTasks", team.open, false],
                ["overdue", team.overdue, team.overdue > 0],
                ["doneMonth", team.done_month, false],
              ] as const
            ).map(([key, n, warn]) => (
              <div key={key} className="bg-muted/50 rounded-xl p-3">
                <dd
                  className={cn(
                    "text-2xl font-semibold tabular-nums",
                    warn && "text-destructive",
                  )}
                >
                  {n}
                </dd>
                <dt className="text-muted-foreground text-xs">{t(key)}</dt>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
