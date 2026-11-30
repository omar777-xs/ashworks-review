import { getTranslations, setRequestLocale } from "next-intl/server";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { getScoreBoard, points, rankName } from "@/lib/score";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { percent } from "../teams/stats";
import type { TaskStatus } from "../tasks/constants";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";

type OpenTask = { title: string; status: TaskStatus; project: string };

/** The people of my own team(s): what each one is working on, their score and today's check-in. */
export default async function MyTeamPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const supabase = await createClient();
  const [t, teamsT, roles, tasksT, access, work, teams, people, board] =
    await Promise.all([
      getTranslations("MyTeam"),
      getTranslations("Teams"),
      getTranslations("Roles"),
      getTranslations("Tasks"),
      getAccess(),
      supabase.rpc("team_work"),
      supabase.from("teams").select("id, name").order("name").limit(100),
      supabase
        .from("profiles")
        .select("id, full_name, email, role, avatar_url")
        .eq("is_active", true)
        .limit(200),
      getScoreBoard(),
    ]);
  if (!access) return null;

  const rows = ok(work).data ?? [];
  const person = new Map((ok(people).data ?? []).map((p) => [p.id, p]));
  const place = new Map(board.map((b, i) => [b.profile_id, i + 1]));
  const score = new Map(board.map((b) => [b.profile_id, b]));
  const myTeams = (ok(teams).data ?? []).filter((team) =>
    rows.some((r) => r.team_id === team.id),
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} />
      {myTeams.length === 0 && (
        <p className="text-muted-foreground">{t("noTeam")}</p>
      )}
      {myTeams.map((team) => {
        // The leader first, then by name.
        const members = rows
          .filter((r) => r.team_id === team.id)
          .sort(
            (a, b) =>
              Number(b.is_leader) - Number(a.is_leader) ||
              (person.get(a.profile_id)?.full_name ?? "").localeCompare(
                person.get(b.profile_id)?.full_name ?? "",
                locale,
              ),
          );
        return (
          <section key={team.id} className="flex flex-col gap-3">
            <h2 className="font-semibold">{team.name}</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {members.map((m) => {
                const p = person.get(m.profile_id);
                const name = p?.full_name || p?.email || "—";
                const tasks = (m.open_tasks ?? []) as OpenTask[];
                const facts = [
                  {
                    label: teamsT("score"),
                    value: points(score.get(m.profile_id)?.total, locale),
                  },
                  {
                    label: t("place"),
                    value: place.has(m.profile_id)
                      ? `#${place.get(m.profile_id)}`
                      : "—",
                  },
                  {
                    label: teamsT("rank"),
                    value: rankName(score.get(m.profile_id), locale),
                  },
                  {
                    label: teamsT("onTime"),
                    value: percent({
                      active: tasks.length,
                      delivered: m.delivered_30,
                      onTime: m.on_time_30,
                      dated: m.dated_30,
                    }),
                  },
                ];
                return (
                  <article
                    key={m.profile_id}
                    className="bg-card flex flex-col gap-4 rounded-2xl border p-5"
                  >
                    <div className="flex items-center gap-3">
                      <Initials
                        name={name}
                        src={avatarUrl(p?.avatar_url)}
                        className="size-11 text-base"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {name}
                          {m.profile_id === access.userId && (
                            <span className="text-muted-foreground font-normal">
                              {" "}
                              ({t("you")})
                            </span>
                          )}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {p ? roles(p.role) : ""}
                          {m.is_leader && ` · ${teamsT("leader")}`}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-xs",
                          m.present_today
                            ? "border-foreground/30"
                            : "text-muted-foreground",
                        )}
                      >
                        {m.present_today ? t("present") : t("notYet")}
                      </span>
                    </div>
                    <dl className="grid grid-cols-4 gap-2 text-center">
                      {facts.map((f) => (
                        <div key={f.label} className="flex flex-col gap-0.5">
                          <dt className="text-muted-foreground text-[11px]">
                            {f.label}
                          </dt>
                          <dd className="text-sm font-medium tabular-nums">
                            {f.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-muted-foreground text-xs">
                        {t("workingOn")}
                      </h3>
                      {tasks.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                          {t("nothingOpen")}
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1 text-sm">
                          {tasks.map((task, i) => (
                            <li key={i} className="flex flex-col">
                              <span className="truncate">{task.title}</span>
                              <span className="text-muted-foreground text-xs">
                                {tasksT(`statuses.${task.status}`)} ·{" "}
                                {task.project}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
