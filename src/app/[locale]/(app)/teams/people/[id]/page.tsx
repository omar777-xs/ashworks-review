import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { cairoDate, today } from "../../../attendance/constants";
import { UUID, daysAgo } from "../../../tasks/constants";
import { percent, statsByPerson } from "../../stats";
import { getScoreBoard, points, rankName } from "@/lib/score";
import { WeekBars } from "../../../dashboard/week-bars";
import { AvatarView } from "@/components/avatar-view";
import { avatarUrl } from "@/lib/avatar";
import { Joined } from "@/components/bidi";

const panel = "bg-card flex flex-col gap-3 rounded-2xl border p-5";

/** One employee: their numbers, current tasks, the reviews their work got, and what they delivered. */
export default async function PersonPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const [t, tasksT, roles, access] = await Promise.all([
    getTranslations("Teams"),
    getTranslations("Tasks"),
    getTranslations("Roles"),
    getAccess(),
  ]);
  if (!access || access.role === "employee") redirect(`/${locale}`);

  const supabase = await createClient();
  const [person, memberships, assigned, reviews, board, monthly] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, role, avatar_url")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("team_members")
        .select("is_leader, teams(name)")
        .eq("profile_id", id)
        .limit(20),
      supabase
        .from("task_assignees")
        .select(
          "profile_id, tasks!inner(id, title, status, due_date, completed_at, projects(name))",
        )
        .eq("profile_id", id)
        .limit(1000),
      // Reviews on tasks this person is assigned to.
      supabase
        .from("task_reviews")
        .select(
          "id, decision, comment, created_at, round, profiles(full_name), tasks!inner(id, title, task_assignees!inner(profile_id))",
        )
        .eq("tasks.task_assignees.profile_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
      getScoreBoard(),
      supabase.rpc("score_by_month", { p_profile: id }),
    ]);
  const score = board.find((r) => r.profile_id === id);
  const months = ok(monthly).data ?? [];
  const p = ok(person).data;
  if (!p) notFound();

  const rows = ok(assigned).data ?? [];
  const since = daysAgo(30);
  const recent = rows.filter(
    (r) => r.tasks.status !== "done" || (r.tasks.completed_at ?? "") >= since,
  );
  const stats = statsByPerson(recent)(id);
  const open = rows
    .map((r) => r.tasks)
    .filter((x) => x.status !== "done")
    .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const delivered = rows
    .map((r) => r.tasks)
    .filter((x) => x.status === "done" && x.completed_at)
    .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!))
    .slice(0, 20);

  const day = today();
  const date = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const name = p.full_name || p.email || "—";
  const teams = (ok(memberships).data ?? [])
    .map(
      (m) =>
        m.teams?.name &&
        (m.is_leader ? `${m.teams.name} (${t("leader")})` : m.teams.name),
    )
    .filter(Boolean)
    .join("، ");
  const tiles = [
    { label: t("score"), value: points(score?.total, locale) },
    { label: t("rank"), value: rankName(score, locale) },
    { label: t("active"), value: String(stats.active) },
    {
      label: t("onTime"),
      value: percent(stats),
      note: stats.dated
        ? t("onTimeOf", { a: stats.onTime, b: stats.dated })
        : undefined,
    },
    { label: t("delivered30"), value: String(stats.delivered) },
  ];

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Link
        href="/teams"
        className="text-muted-foreground text-sm hover:underline"
      >
        {t("back")}
      </Link>
      <header className="flex items-center gap-4">
        <AvatarView
          id="person-photo"
          name={name}
          src={avatarUrl(p.avatar_url)}
          openLabel={t("photoOpen", { name })}
          className="size-16 text-2xl"
        />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{name}</h1>
          <p className="text-muted-foreground text-sm">
            {<Joined parts={[roles(p.role), teams]} />}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map((x) => (
          <div
            key={x.label}
            className="bg-card flex flex-col gap-1 rounded-2xl border p-4"
          >
            <span className="text-muted-foreground text-xs">{x.label}</span>
            <span className="text-2xl font-medium tabular-nums">{x.value}</span>
            {x.note && (
              <span className="text-muted-foreground text-xs">{x.note}</span>
            )}
          </div>
        ))}
      </div>

      <section className={panel}>
        <h2 className="font-medium">{t("scoreOverTime")}</h2>
        {months.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("scoreSoon")}</p>
        ) : (
          <WeekBars
            values={months.map((m) => Number(m.points))}
            labels={months.map((m) =>
              new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString(locale, {
                month: "short",
                timeZone: "UTC",
              }),
            )}
            title={t("scoreOverTime")}
          />
        )}
      </section>

      <section className={panel}>
        <h2 className="font-medium">
          {t("openTasks")}{" "}
          <span className="text-muted-foreground">{open.length}</span>
        </h2>
        {open.length === 0 && (
          <p className="text-muted-foreground text-sm">{t("none")}</p>
        )}
        <ul className="flex flex-col divide-y text-sm">
          {open.map((x) => (
            <li
              key={x.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
            >
              <Link
                href={`/tasks/${x.id}`}
                className="me-auto font-medium hover:underline"
              >
                {x.title}
              </Link>
              <span className="text-muted-foreground text-xs">
                {x.projects?.name}
              </span>
              <span className="text-muted-foreground text-xs">
                {tasksT(`statuses.${x.status}`)}
              </span>
              {x.due_date && (
                <span
                  dir="ltr"
                  className={cn(
                    "text-xs tabular-nums",
                    x.due_date < day && "text-destructive",
                  )}
                >
                  {x.due_date}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={panel}>
        <h2 className="font-medium">{t("reviews")}</h2>
        {(ok(reviews).data ?? []).length === 0 && (
          <p className="text-muted-foreground text-sm">{t("none")}</p>
        )}
        <ul className="flex flex-col gap-2 text-sm">
          {ok(reviews).data?.map((r) => (
            <li key={r.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap gap-x-3">
                <b>{tasksT(`decisions.${r.decision}`)}</b>
                <Link href={`/tasks/${r.tasks.id}`} className="underline">
                  {r.tasks.title}
                </Link>
                <span className="text-muted-foreground">
                  {tasksT("round", { n: r.round })} · {r.profiles?.full_name} ·{" "}
                  {date(cairoDate(r.created_at))}
                </span>
              </div>
              {r.comment && <p className="mt-1">{r.comment}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className={panel}>
        <h2 className="font-medium">{t("history")}</h2>
        {delivered.length === 0 && (
          <p className="text-muted-foreground text-sm">{t("none")}</p>
        )}
        <ul className="flex flex-col divide-y text-sm">
          {delivered.map((x) => {
            const closed = cairoDate(x.completed_at!);
            const late = !!x.due_date && closed > x.due_date;
            return (
              <li
                key={x.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
              >
                <Link
                  href={`/tasks/${x.id}`}
                  className="me-auto font-medium hover:underline"
                >
                  {x.title}
                </Link>
                <span className="text-muted-foreground text-xs">
                  {date(closed)}
                </span>
                {x.due_date && (
                  <span
                    className={cn(
                      "text-xs",
                      late ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {late ? t("late") : t("inTime")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
