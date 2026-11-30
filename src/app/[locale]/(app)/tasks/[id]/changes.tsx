import { getTranslations } from "next-intl/server";
import type { TaskStatus } from "../constants";

type Name = { full_name: string } | null;
export type StatusChange = {
  id: number;
  status: TaskStatus;
  changed_at: string;
  who: Name;
};
export type TaskEvent = {
  id: number;
  kind: string;
  old_value: string | null;
  new_value: string | null;
  changed_at: string;
  who: Name;
  person: Name;
};
export type ReviewEntry = {
  id: string;
  decision: "approved" | "changes_requested";
  cause: string | null;
  comment: string | null;
  round: number;
  created_at: string;
  who: Name;
};
export type LinkEntry = {
  id: string;
  label: string;
  url: string;
  round: number;
  created_at: string;
  who: Name;
};

/**
 * The task's story, oldest first: created, status changes, due date and people,
 * review decisions and the links delivered. Everything here is written by the database.
 */
export async function TaskChanges({
  created,
  statuses,
  events,
  reviews,
  links,
  locale,
}: {
  created: { at: string; who: Name };
  statuses: StatusChange[];
  events: TaskEvent[];
  reviews: ReviewEntry[];
  links: LinkEntry[];
  locale: string;
}) {
  const t = await getTranslations("Tasks");
  const someone = t("changes.someone");
  // Written out ("20 Nov 2026") so the date reads the right way inside an Arabic sentence.
  const day = (d: string | null) =>
    d
      ? new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
      : t("changes.noDate");
  const name = (n: Name) => n?.full_name || someone;

  type Row = { key: string; at: string; text: string; extra?: React.ReactNode };
  const rows: Row[] = [
    {
      key: "created",
      at: created.at,
      text: t("changes.created", { who: name(created.who) }),
    },
    ...statuses.map((s) => ({
      key: `s${s.id}`,
      at: s.changed_at,
      // Rows with nobody behind them were recorded when the history started.
      text: s.who
        ? t("changes.status", {
            who: name(s.who),
            status: t(`statuses.${s.status}`),
          })
        : t("changes.statusStart", { status: t(`statuses.${s.status}`) }),
    })),
    ...events.map((e) => ({
      key: `e${e.id}`,
      at: e.changed_at,
      text:
        e.kind === "due_date"
          ? t("changes.due", {
              who: name(e.who),
              from: day(e.old_value),
              to: day(e.new_value),
            })
          : t(
              e.kind === "assignee_added" ? "changes.added" : "changes.removed",
              {
                who: name(e.who),
                person: name(e.person),
              },
            ),
    })),
    ...reviews.map((r) => ({
      key: `r${r.id}`,
      at: r.created_at,
      text:
        r.decision === "approved"
          ? t("changes.approved", { who: name(r.who) })
          : t("changes.changesAsked", { who: name(r.who), n: r.round }),
      extra:
        r.cause || r.comment ? (
          <span className="text-muted-foreground block text-xs">
            {[r.cause && t(`causes.${r.cause}`), r.comment]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ) : undefined,
    })),
    ...links.map((l) => ({
      key: `l${l.id}`,
      at: l.created_at,
      text: t("changes.link", { who: name(l.who), label: l.label }),
      extra: (
        <a
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="text-muted-foreground hover:text-foreground block truncate text-xs underline"
        >
          {l.url}
        </a>
      ),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const when = (s: string) =>
    new Date(s).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Cairo",
    });

  return (
    <section className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="font-semibold">{t("changes.title")}</h2>
      <ol className="flex flex-col divide-y text-sm">
        {rows.map((r) => (
          <li
            key={r.key}
            className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0"
          >
            <span className="min-w-0">
              {r.text}
              {r.extra}
            </span>
            <span className="text-muted-foreground shrink-0 text-xs leading-5">
              {when(r.at)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
