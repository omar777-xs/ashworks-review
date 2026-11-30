import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { AppRole } from "@/lib/supabase/database.types";
import { points, rankName, type BoardRow } from "@/lib/score";
import { percent, type PersonStats } from "./stats";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";

export type Person = {
  id: string;
  full_name: string;
  email: string | null;
  role: AppRole;
  avatar_url: string | null;
};

/** One employee in a team: who they are, their points and rank, and how their work is going. */
export async function PersonCard({
  person,
  stats,
  score,
  locale,
  leader,
}: {
  person: Person;
  stats: PersonStats;
  score: BoardRow | undefined;
  locale: string;
  leader?: boolean;
}) {
  const [t, roles] = await Promise.all([
    getTranslations("Teams"),
    getTranslations("Roles"),
  ]);
  const name = person.full_name || person.email || "—";
  const facts = [
    { label: t("score"), value: points(score?.total, locale) },
    { label: t("rank"), value: rankName(score, locale) },
    { label: t("active"), value: String(stats.active) },
    { label: t("onTime"), value: percent(stats) },
  ];

  return (
    <Link
      href={`/teams/people/${person.id}`}
      className="bg-card lift hover:bg-accent flex flex-col gap-4 rounded-2xl border p-5"
    >
      <div className="flex items-center gap-3">
        <Initials
          name={name}
          src={avatarUrl(person.avatar_url)}
          className="size-11 text-base"
        />
        <div className="min-w-0">
          <p className="truncate font-medium">{name}</p>
          <p className="text-muted-foreground text-xs">
            {roles(person.role)}
            {leader && ` · ${t("leader")}`}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-4 gap-2 text-center">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-[11px]">{f.label}</dt>
            <dd className="text-sm font-medium tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}
