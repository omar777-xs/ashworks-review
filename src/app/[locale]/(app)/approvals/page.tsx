import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import { reviewTask } from "../tasks/actions";
import { CAUSES } from "../tasks/constants";
import { Joined } from "@/components/bidi";

const TABS = ["pending", "approved", "changes"] as const;
const row = "flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5 text-sm";
const field =
  "border-input bg-transparent h-9 rounded-full border px-3 text-sm";

/** Tasks waiting for review, with approve / request changes in place, and the latest reviews. */
export default async function ApprovalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ e?: string; tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tasksT, access, sp] = await Promise.all([
    getTranslations("Approvals"),
    getTranslations("Tasks"),
    getAccess(),
    searchParams,
  ]);
  const manage = can(access, "manage_tasks");
  const approve = can(access, "approve_tasks");
  if (!manage && !approve) redirect(`/${locale}`);
  const tab = TABS.find((x) => x === sp.tab) ?? "pending";

  const supabase = await createClient();
  const [pending, history] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, review_round, updated_at, projects(name, clients(name)), task_assignees(profiles(full_name, avatar_url))",
      )
      .eq("status", "in_review")
      .order("updated_at")
      .limit(100),
    tab === "pending"
      ? null
      : supabase
          .from("task_reviews")
          .select(
            "id, round, phase, decision, comment, created_at, tasks(id, title), profiles(full_name, avatar_url)",
          )
          .eq("decision", tab === "approved" ? "approved" : "changes_requested")
          .order("created_at", { ascending: false })
          .limit(30),
  ]);
  const tasks = ok(pending).data ?? [];
  const reviews = history ? (ok(history).data ?? []) : [];
  const date = (s: string) =>
    new Date(s).toLocaleDateString(locale, { day: "numeric", month: "short" });

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <PageHeader title={t("title")} sub={t("sub")} />
      {sp.e && (
        <p role="alert" className="text-destructive text-sm">
          {sp.e === "cause" ? tasksT("causeNeeded") : tasksT("actionFailed")}
        </p>
      )}

      <section className="bg-card flex flex-col gap-2 rounded-2xl border p-5">
        <Segmented
          label={t("title")}
          items={TABS.map((x) => ({
            key: x,
            href: x === "pending" ? "/approvals" : `/approvals?tab=${x}`,
            label: t(`tabs.${x}`, { n: tasks.length }),
            active: x === tab,
          }))}
        />

        {tab === "pending" ? (
          tasks.length === 0 ? (
            <p className="text-muted-foreground py-3 text-sm">
              {t("pendingEmpty")}
            </p>
          ) : (
            <ul className="divide-y">
              {tasks.map((x) => {
                const people = x.task_assignees
                  .map((a) => a.profiles?.full_name)
                  .filter((n): n is string => !!n);
                return (
                  <li key={x.id} className={row}>
                    <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
                      <Initials
                        name={people[0] ?? "—"}
                        src={avatarUrl(
                          x.task_assignees.find((a) => a.profiles?.full_name)
                            ?.profiles?.avatar_url,
                        )}
                        className="size-9 text-sm"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/tasks/${x.id}`}
                          className="font-medium hover:underline"
                        >
                          {x.title}
                        </Link>
                        <p className="text-muted-foreground truncate text-xs">
                          {
                            <Joined
                              parts={[
                                x.projects?.clients?.name ?? x.projects?.name,
                                people.length &&
                                  t("by", { names: people.join("، ") }),
                                tasksT("round", { n: x.review_round }),
                              ]}
                            />
                          }
                        </p>
                      </div>
                    </div>
                    <span className="text-muted-foreground text-xs">
                      {t("waitingSince", { date: date(x.updated_at) })}
                    </span>
                    <form action={reviewTask} className="contents">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="id" value={x.id} />
                      <input type="hidden" name="back" value="approvals" />
                      {manage && (
                        // Asking for changes needs a reason, so it opens its fields first (no JS).
                        <details className="group open:order-last open:basis-full">
                          <summary className="border-input hover:bg-muted dark:bg-input/30 flex h-9 w-fit cursor-pointer list-none items-center rounded-full border px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                            {tasksT("requestChanges")}
                          </summary>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <select
                              name="cause"
                              defaultValue=""
                              aria-label={tasksT("causeLabel")}
                              className={field}
                            >
                              <option value="">{tasksT("causeLabel")}</option>
                              {CAUSES.map((c) => (
                                <option key={c} value={c}>
                                  {tasksT(`causes.${c}`)}
                                </option>
                              ))}
                            </select>
                            <Input
                              name="comment"
                              maxLength={2000}
                              placeholder={tasksT("comment")}
                              aria-label={tasksT("comment")}
                              className="h-9 min-w-40 flex-1 rounded-full px-3.5"
                            />
                            <Button
                              type="submit"
                              name="decision"
                              value="changes_requested"
                              variant="outline"
                              size="pill"
                            >
                              {tasksT("send")}
                            </Button>
                          </div>
                        </details>
                      )}
                      {approve && (
                        <Button
                          type="submit"
                          name="decision"
                          value="approved"
                          variant="chrome"
                          size="pill"
                        >
                          {tasksT("approve")}
                        </Button>
                      )}
                    </form>
                  </li>
                );
              })}
            </ul>
          )
        ) : reviews.length === 0 ? (
          <p className="text-muted-foreground py-3 text-sm">
            {tasksT("noReviews")}
          </p>
        ) : (
          <ul className="divide-y">
            {reviews.map((r) => (
              <li key={r.id} className={row}>
                <Initials
                  name={r.profiles?.full_name ?? "—"}
                  src={avatarUrl(r.profiles?.avatar_url)}
                  className="size-9 text-sm"
                />
                <div className="min-w-0 flex-1">
                  {r.tasks ? (
                    <Link
                      href={`/tasks/${r.tasks.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.tasks.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                  <p className="text-muted-foreground text-xs">
                    {
                      <Joined
                        parts={[
                          r.profiles?.full_name,
                          tasksT("round", { n: r.round }),
                          tasksT("phase", { n: r.phase }),
                        ]}
                      />
                    }
                  </p>
                  {r.comment && <p className="mt-1">{r.comment}</p>}
                </div>
                <span className="text-muted-foreground text-xs">
                  {date(r.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
