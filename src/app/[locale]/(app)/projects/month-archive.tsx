import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { Stack, type Face } from "@/components/initials";
import { face } from "@/lib/avatar";
import { cairoInstant, monthRange } from "../attendance/constants";
import { colorOf, fillOf } from "./constants";

/**
 * The month archive: every project that had a task approved in the month, or
 * started in it, grouped by its kind. Each card opens the project on that month. RLS keeps
 * everyone to the projects they may see.
 */
export async function MonthArchive({ month }: { month: string }) {
  const t = await getTranslations("Projects");
  const { from, to } = monthRange(month);
  const supabase = await createClient();
  const [doneRes, startedRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("project_id, task_assignees(profiles(full_name, avatar_url))")
      .gte("completed_at", cairoInstant(from, "00:00"))
      .lt("completed_at", cairoInstant(to, "00:00"))
      .limit(3000),
    supabase
      .from("projects")
      .select("id")
      .gte("start_date", from)
      .lt("start_date", to)
      .limit(500),
  ]);
  const done = ok(doneRes).data ?? [];
  const ids = [
    ...new Set([
      ...done.map((x) => x.project_id),
      ...(ok(startedRes).data ?? []).map((x) => x.id),
    ]),
  ];
  if (ids.length === 0)
    return <p className="text-muted-foreground">{t("archive.empty")}</p>;

  const projects =
    ok(
      await supabase
        .from("projects")
        .select("id, name, color, kind, clients(name)")
        .in("id", ids)
        .order("name")
        .limit(500),
    ).data ?? [];

  // Tasks approved this month and the people on them, per project.
  // people: by name, so each person shows once.
  const counts = new Map<string, { n: number; people: Map<string, Face> }>();
  for (const x of done) {
    const c = counts.get(x.project_id) ?? { n: 0, people: new Map() };
    c.n++;
    for (const a of x.task_assignees)
      if (a.profiles?.full_name)
        c.people.set(a.profiles.full_name, face(a.profiles));
    counts.set(x.project_id, c);
  }
  const groups = new Map<string, typeof projects>();
  for (const p of projects) {
    const k = p.kind?.trim() || t("archive.noKind");
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }

  return (
    <div className="flex flex-col gap-5">
      {[...groups].map(([kind, rows]) => (
        <section key={kind} className="flex flex-col gap-3">
          <h2 className="font-semibold">
            <bdi>{kind}</bdi>{" "}
            <span className="text-muted-foreground font-normal">
              {rows.length}
            </span>
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((p, i) => {
              const c = counts.get(p.id);
              return (
                <li
                  key={p.id}
                  // Cards rise in one after another (globals.css .enter).
                  className="enter"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <Link
                    href={{ pathname: `/projects/${p.id}`, query: { month } }}
                    className="bg-card lift flex h-full flex-col gap-2 rounded-2xl border p-4"
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <i
                        aria-hidden
                        className="size-3 shrink-0 rounded-full ring-1 ring-black/10 ring-inset"
                        style={{ background: fillOf(colorOf(p.id, p.color)) }}
                      />
                      <bdi className="truncate">{p.name}</bdi>
                    </span>
                    {p.clients?.name && (
                      <span className="text-muted-foreground text-sm">
                        <bdi>{p.clients.name}</bdi>
                      </span>
                    )}
                    <span className="mt-auto flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">
                        {t("archive.done", { n: c?.n ?? 0 })}
                      </span>
                      <Stack people={[...(c?.people.values() ?? [])]} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
