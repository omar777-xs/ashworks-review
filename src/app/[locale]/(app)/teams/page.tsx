import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { daysAgo } from "../tasks/constants";
import {
  addMember,
  createTeam,
  deleteTeam,
  removeMember,
  renameTeam,
  setLeader,
} from "./actions";
import { PersonCard, type Person } from "./person-card";
import { statsByPerson } from "./stats";
import { getScoreBoard } from "@/lib/score";

const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
const sel = "border-input bg-transparent h-8 rounded-lg border px-2 text-sm";

/** Every team with its people as cards. Owners and admins with manage_users also edit the teams here. */
export default async function TeamsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Teams"),
    getAccess(),
    searchParams,
  ]);
  if (!access || access.role === "employee") redirect(`/${locale}`);
  const manage = can(access, "manage_users");

  const supabase = await createClient();
  const [teamRows, peopleRows, workRows, board] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, team_members(profile_id, is_leader)")
      .order("name")
      .limit(100),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, avatar_url")
      .eq("is_active", true)
      .order("full_name")
      .limit(200),
    // Open tasks, plus tasks finished in the last 30 days (for the on-time rate).
    supabase
      .from("task_assignees")
      .select("profile_id, tasks!inner(status, due_date, completed_at)")
      .or(`status.neq.done,completed_at.gte."${daysAgo(30)}"`, {
        referencedTable: "tasks",
      })
      .limit(5000),
    getScoreBoard(),
  ]);
  const scoreOf = (id: string) => board.find((r) => r.profile_id === id);
  const teams = ok(teamRows).data ?? [];
  const people = new Map<string, Person>(
    (ok(peopleRows).data ?? []).map((p) => [p.id, p]),
  );
  const stats = statsByPerson(ok(workRows).data ?? []);
  const inTeam = new Set(
    teams.flatMap((x) => x.team_members.map((m) => m.profile_id)),
  );
  const loose = [...people.values()].filter((p) => !inTeam.has(p.id));
  const nameOf = (id: string) => {
    const p = people.get(id);
    return p?.full_name || p?.email || "—";
  };
  const hidden = (teamId: string) => (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="team_id" value={teamId} />
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} sub={t("hint")}>
        {manage && (
          <form action={createTeam} className="flex gap-2">
            <input type="hidden" name="locale" value={locale} />
            <Input
              name="name"
              required
              maxLength={60}
              placeholder={t("newTeam")}
              aria-label={t("newTeam")}
              className="h-9 w-48 rounded-full px-3.5"
            />
            <Button type="submit" variant="chrome" size="pill">
              {t("add")}
            </Button>
          </form>
        )}
      </PageHeader>
      {sp.e && (
        <p role="alert" className="text-destructive text-sm">
          {t("failed")}
        </p>
      )}
      {teams.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      )}

      {teams.map((team) => {
        // Leaders first, then by name; people who were deactivated are left out.
        const members = team.team_members
          .filter((m) => people.has(m.profile_id))
          .sort(
            (a, b) =>
              Number(b.is_leader) - Number(a.is_leader) ||
              nameOf(a.profile_id).localeCompare(nameOf(b.profile_id)),
          );
        const others = [...people.values()].filter(
          (p) => !members.some((m) => m.profile_id === p.id),
        );
        return (
          <section key={team.id} className="flex flex-col gap-3">
            <h2 className="font-semibold">
              {team.name}{" "}
              <span className="text-muted-foreground">{members.length}</span>
            </h2>
            {members.length === 0 && (
              <p className="text-muted-foreground text-sm">{t("noMembers")}</p>
            )}
            <div className={grid}>
              {members.map((m) => (
                <PersonCard
                  key={m.profile_id}
                  person={people.get(m.profile_id)!}
                  stats={stats(m.profile_id)}
                  score={scoreOf(m.profile_id)}
                  locale={locale}
                  leader={m.is_leader}
                />
              ))}
            </div>

            {manage && (
              <details className="bg-card rounded-2xl border p-4 text-sm">
                <summary className="cursor-pointer font-medium">
                  {t("edit")}
                </summary>
                <div className="mt-3 flex flex-col gap-4">
                  <form action={renameTeam} className="flex flex-wrap gap-2">
                    {hidden(team.id)}
                    <Input
                      name="name"
                      required
                      maxLength={60}
                      defaultValue={team.name}
                      aria-label={t("teamName")}
                      className="w-48"
                    />
                    <Button type="submit" variant="outline">
                      {t("rename")}
                    </Button>
                  </form>

                  {others.length > 0 && (
                    <form action={addMember} className="flex flex-wrap gap-2">
                      {hidden(team.id)}
                      <select
                        name="profile_id"
                        required
                        defaultValue=""
                        aria-label={t("addMember")}
                        className={sel}
                      >
                        <option value="" disabled>
                          {t("addMember")}
                        </option>
                        {others.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name || p.email}
                          </option>
                        ))}
                      </select>
                      <Button type="submit" variant="outline">
                        {t("add")}
                      </Button>
                    </form>
                  )}

                  {members.length > 0 && (
                    <ul className="flex flex-col gap-2">
                      {members.map((m) => (
                        <li
                          key={m.profile_id}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="me-auto">
                            {nameOf(m.profile_id)}
                          </span>
                          <form action={setLeader}>
                            {hidden(team.id)}
                            <input
                              type="hidden"
                              name="profile_id"
                              value={m.profile_id}
                            />
                            <input
                              type="hidden"
                              name="leader"
                              value={m.is_leader ? "0" : "1"}
                            />
                            <Button type="submit" variant="ghost" size="sm">
                              {m.is_leader ? t("unsetLeader") : t("setLeader")}
                            </Button>
                          </form>
                          <form action={removeMember}>
                            {hidden(team.id)}
                            <input
                              type="hidden"
                              name="profile_id"
                              value={m.profile_id}
                            />
                            <Button type="submit" variant="ghost" size="sm">
                              {t("remove")}
                            </Button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form action={deleteTeam}>
                    {hidden(team.id)}
                    <ConfirmButton size="sm">{t("deleteTeam")}</ConfirmButton>
                  </form>
                </div>
              </details>
            )}
          </section>
        );
      })}

      {loose.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium">
            {t("noTeam")}{" "}
            <span className="text-muted-foreground">{loose.length}</span>
          </h2>
          <div className={grid}>
            {loose.map((p) => (
              <PersonCard
                key={p.id}
                person={p}
                stats={stats(p.id)}
                score={scoreOf(p.id)}
                locale={locale}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
