import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { avatarUrl, face } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { PageHeader } from "@/components/page-header";
import { Plus } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import {
  addComment,
  addLink,
  deleteComment,
  deleteLink,
  reviewTask,
  setReviewMeta,
} from "../actions";
import { CAUSES, UUID } from "../constants";
import { PriorityPill } from "../priority-pill";
import { TaskChanges } from "./changes";
import { Joined } from "@/components/bidi";

const panel = "bg-card flex flex-col gap-4 rounded-2xl border p-5";
const sel = "border-input bg-transparent h-9 rounded-full border px-3 text-sm";
const MAX_ROUNDS = 10;

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [
    { data: task },
    { data: reviews },
    links,
    comments,
    statuses,
    events,
    access,
    t,
    sp,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, description, status, priority, due_date, drive_url, review_round, review_phase, repeat, repeat_on, created_at, creator:profiles!created_by(full_name), project_id, projects(name, clients(name)), task_assignees(profile_id, profiles(full_name, avatar_url))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("task_reviews")
      .select(
        "id, round, decision, cause, comment, created_at, who:profiles(full_name)",
      )
      .eq("task_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    // Links delivered on the task, oldest first.
    supabase
      .from("task_links")
      .select(
        "id, label, url, round, created_at, added_by, who:profiles(full_name)",
      )
      .eq("task_id", id)
      .order("created_at")
      .limit(100),
    // Oldest first, like a conversation. RLS returns nothing to people who may not see them.
    supabase
      .from("task_comments")
      .select(
        "id, body, created_at, author_id, profiles(full_name, avatar_url)",
      )
      .eq("task_id", id)
      .order("created_at")
      .limit(200),
    // Change history: status (task_status_log) plus due date and people (task_events).
    supabase
      .from("task_status_log")
      .select("id, status, changed_at, who:profiles(full_name)")
      .eq("task_id", id)
      .order("changed_at", { ascending: false })
      .limit(50),
    supabase
      .from("task_events")
      .select(
        "id, kind, old_value, new_value, changed_at, who:profiles!task_events_changed_by_fkey(full_name), person:profiles!task_events_profile_id_fkey(full_name)",
      )
      .eq("task_id", id)
      .order("changed_at", { ascending: false })
      .limit(50),
    getAccess(),
    getTranslations("Tasks"),
    searchParams,
  ]);
  if (!task) notFound();
  const manage = can(access, "manage_tasks");
  const approve = can(access, "approve_tasks");
  // Same rule as the database: assignees, owners, and admins with manage_tasks.
  const canComment =
    manage || task.task_assignees.some((a) => a.profile_id === access?.userId);
  const thread = ok(comments).data ?? [];
  const delivered = ok(links).data ?? [];
  // One row at run time; the generated types read it as a list (two paths lead to profiles).
  const creator: { full_name: string } | null = Array.isArray(task.creator)
    ? (task.creator[0] ?? null)
    : task.creator;
  const people = task.task_assignees
    .filter((a) => a.profiles?.full_name)
    .map((a) => face(a.profiles));
  const client = task.projects?.clients?.name;
  const when = (s: string) =>
    new Date(s).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Cairo",
    });
  const due = task.due_date
    ? new Date(`${task.due_date}T00:00:00Z`).toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={task.id} />
    </>
  );
  const row = (label: string, value: React.ReactNode) => (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{value}</dd>
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={task.title}
        sub={
          <Link
            href={`/projects/${task.project_id}`}
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            <Joined parts={[client, task.projects?.name]} />
          </Link>
        }
      >
        {manage && (
          <Link
            href={`/tasks/${task.id}/edit`}
            className={buttonVariants({ variant: "outline", size: "pill" })}
          >
            {t("edit")}
          </Link>
        )}
      </PageHeader>
      {sp.e && (
        <p role="alert" className="text-destructive text-sm">
          {sp.e === "cause"
            ? t("causeNeeded")
            : sp.e === "link"
              ? t("links.invalid")
              : t("actionFailed")}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-4">
          <section className={panel}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">{t("details")}</h2>
              <span className="bg-foreground text-background rounded-full px-2.5 py-0.5 text-xs font-medium">
                {t(`statuses.${task.status}`)}
              </span>
            </div>

            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-3 text-sm">
              {row(t("client"), client ?? "—")}
              {row(t("project"), task.projects?.name ?? "—")}
              {row(
                t("assignees"),
                people.length ? (
                  <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {people.map((p, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <Initials
                          name={p.name}
                          src={p.src}
                          className="size-5 text-[0.6rem]"
                        />
                        {p.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  "—"
                ),
              )}
              {row(
                t("priority"),
                <PriorityPill
                  priority={task.priority}
                  label={t(`priorities.${task.priority}`)}
                />,
              )}
              {row(t("dueDate"), due)}
              {row(t("phaseLabel"), t("phaseOf", { n: task.review_phase }))}
              {row(
                t("roundLabel"),
                <span dir="ltr" className="inline-block tabular-nums">
                  {task.review_round} / {MAX_ROUNDS}
                </span>,
              )}
              {task.repeat &&
                row(
                  t("repeat"),
                  task.repeat_on
                    ? t("repeatNext", {
                        every: t(`repeats.${task.repeat}`),
                        date: new Date(
                          `${task.repeat_on}T00:00:00Z`,
                        ).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                          timeZone: "UTC",
                        }),
                      })
                    : t(`repeats.${task.repeat}`),
                )}
              {task.drive_url &&
                row(
                  t("driveUrl"),
                  <a
                    href={task.drive_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground underline"
                  >
                    {t("openDrive")}
                  </a>,
                )}
            </dl>

            <div className="flex items-center gap-3">
              <div aria-hidden className="flex flex-1 gap-1">
                {Array.from({ length: MAX_ROUNDS }, (_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1 flex-1 rounded-full",
                      i < task.review_round ? "bg-foreground/80" : "bg-muted",
                    )}
                  />
                ))}
              </div>
              <span className="text-muted-foreground text-xs">
                {t("revisionRounds")}
              </span>
            </div>

            {task.description && (
              <div className="flex flex-col gap-1 text-sm">
                <h3 className="text-muted-foreground text-xs">
                  {t("description")}
                </h3>
                <p className="whitespace-pre-wrap">{task.description}</p>
              </div>
            )}

            {(manage || approve) && task.status === "in_review" && (
              <form
                action={reviewTask}
                className="flex flex-col gap-2.5 border-t pt-4"
              >
                {hidden}
                <Input
                  name="comment"
                  maxLength={2000}
                  placeholder={t("comment")}
                  aria-label={t("comment")}
                  className="h-9 rounded-full px-3.5"
                />
                {manage && (
                  <select
                    name="cause"
                    defaultValue=""
                    aria-label={t("causeLabel")}
                    className={sel}
                  >
                    <option value="">{t("causeLabel")}</option>
                    {CAUSES.map((c) => (
                      <option key={c} value={c}>
                        {t(`causes.${c}`)}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {manage && (
                    <Button
                      type="submit"
                      name="decision"
                      value="changes_requested"
                      variant="outline"
                      size="pill"
                    >
                      {t("requestChanges")}
                    </Button>
                  )}
                  {approve && (
                    <Button
                      type="submit"
                      name="decision"
                      value="approved"
                      variant="chrome"
                      size="pill"
                      className={cn(!manage && "col-span-2")}
                    >
                      {t("approve")}
                    </Button>
                  )}
                </div>
              </form>
            )}

            {manage && (
              // Tapping a phase saves it at once (with the round shown); Save keeps the phase.
              <form
                action={setReviewMeta}
                className="flex flex-col gap-3 border-t pt-4"
              >
                {hidden}
                <div className="flex flex-col gap-2">
                  <span className="text-muted-foreground text-xs">
                    {t("phaseLabel")}
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="submit"
                        name="phase"
                        value={n}
                        aria-label={t("phase", { n })}
                        aria-pressed={n === task.review_phase}
                        className={cn(
                          "h-9 rounded-full border text-sm font-medium tabular-nums transition-colors",
                          n === task.review_phase
                            ? "bg-foreground/12 border-foreground/25"
                            : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <label className="text-muted-foreground flex flex-col gap-1 text-xs">
                    {t("roundLabel")}
                    <select
                      name="round"
                      defaultValue={task.review_round}
                      className={sel}
                    >
                      {Array.from({ length: MAX_ROUNDS + 1 }, (_, n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    type="submit"
                    name="phase"
                    value={String(task.review_phase)}
                    variant="outline"
                    size="pill"
                  >
                    {t("save")}
                  </Button>
                </div>
              </form>
            )}
          </section>

          <section id="links" className={cn(panel, "scroll-mt-20")}>
            <h2 className="font-semibold">
              {t("links.title")}{" "}
              <span className="text-muted-foreground font-normal">
                {delivered.length}
              </span>
            </h2>
            {delivered.length === 0 && (
              <p className="text-muted-foreground text-sm">
                {t("links.empty")}
              </p>
            )}
            {delivered.length > 0 && (
              <ul className="flex flex-col gap-2.5 text-sm">
                {delivered.map((l) => (
                  <li
                    key={l.id}
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1"
                  >
                    <span className="bg-muted shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                      <bdi>{l.label}</bdi>
                    </span>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="hover:text-foreground min-w-0 flex-1 truncate underline underline-offset-4"
                    >
                      {l.url}
                    </a>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      <Joined
                        parts={[l.who?.full_name, t("round", { n: l.round })]}
                      />
                    </span>
                    {(l.added_by === access?.userId ||
                      access?.role === "owner") && (
                      <form action={deleteLink}>
                        {hidden}
                        <input type="hidden" name="link_id" value={l.id} />
                        <ConfirmButton variant="ghost" size="xs">
                          {t("links.delete")}
                        </ConfirmButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canComment && (
              // A plain <details>: the "+" opens the form without any script.
              <details>
                <summary
                  className={cn(
                    buttonVariants({ variant: "outline", size: "pill-sm" }),
                    "w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden",
                  )}
                >
                  <Plus aria-hidden />
                  {t("links.add")}
                </summary>
                <form
                  action={addLink}
                  className="mt-3 grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
                >
                  {hidden}
                  <Input
                    name="label"
                    required
                    maxLength={60}
                    list="link-labels"
                    placeholder={t("links.label")}
                    aria-label={t("links.label")}
                    className="h-9 rounded-full px-3.5"
                  />
                  <Input
                    name="url"
                    type="url"
                    required
                    maxLength={500}
                    dir="ltr"
                    placeholder="https://drive.google.com/…"
                    aria-label={t("links.url")}
                    className="h-9 rounded-full px-3.5"
                  />
                  <Button type="submit" variant="chrome" size="pill">
                    {t("links.save")}
                  </Button>
                </form>
                <datalist id="link-labels">
                  {t("links.suggestions")
                    .split(",")
                    .map((s) => (
                      <option key={s} value={s} />
                    ))}
                </datalist>
              </details>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <TaskChanges
            created={{ at: task.created_at, who: creator }}
            statuses={ok(statuses).data ?? []}
            events={ok(events).data ?? []}
            reviews={reviews ?? []}
            links={delivered}
            locale={locale}
          />

          <section id="comments" className={cn(panel, "scroll-mt-20")}>
            <h2 className="font-semibold">
              {t("comments")}{" "}
              <span className="text-muted-foreground font-normal">
                {thread.length}
              </span>
            </h2>
            {!canComment ? (
              <p className="text-muted-foreground text-sm">
                {t("commentsHidden")}
              </p>
            ) : (
              <>
                {thread.length === 0 && (
                  <p className="text-muted-foreground text-sm">
                    {t("noComments")}
                  </p>
                )}
                <ul className="flex flex-col gap-3 text-sm">
                  {thread.map((c) => {
                    const mine = c.author_id === access?.userId;
                    const name = c.profiles?.full_name || "—";
                    return (
                      // The comment's notification links here (#c-<id>).
                      <li
                        key={c.id}
                        id={`c-${c.id}`}
                        className="flex scroll-mt-20 gap-3"
                      >
                        <Initials
                          name={name}
                          src={avatarUrl(c.profiles?.avatar_url)}
                          className="size-7 text-xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="font-medium">{name}</span>
                            <span className="text-muted-foreground me-auto text-xs">
                              {when(c.created_at)}
                            </span>
                            {(mine || access?.role === "owner") && (
                              <form action={deleteComment}>
                                <input
                                  type="hidden"
                                  name="locale"
                                  value={locale}
                                />
                                <input
                                  type="hidden"
                                  name="task_id"
                                  value={task.id}
                                />
                                <input type="hidden" name="id" value={c.id} />
                                <ConfirmButton variant="ghost" size="xs">
                                  {t("deleteComment")}
                                </ConfirmButton>
                              </form>
                            )}
                          </div>
                          <p className="mt-0.5 whitespace-pre-wrap">{c.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <form action={addComment} className="flex flex-col gap-2">
                  {hidden}
                  <textarea
                    name="body"
                    required
                    maxLength={2000}
                    rows={3}
                    placeholder={t("writeComment")}
                    aria-label={t("writeComment")}
                    className="border-input focus-visible:border-ring focus-visible:ring-ring/50 rounded-2xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus-visible:ring-3"
                  />
                  <Button type="submit" size="pill" className="self-start">
                    {t("send")}
                  </Button>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
