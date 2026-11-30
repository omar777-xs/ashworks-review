import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { today } from "../attendance/constants";

/**
 * Employees: all their open tasks that are overdue or due today (Cairo), oldest first (every one of them); a long list scrolls inside the card. Hidden when none.
 */
export async function MyDay({
  userId,
  locale,
}: {
  userId: string;
  locale: string;
}) {
  const day = today();
  const supabase = await createClient();
  const [t, res] = await Promise.all([
    getTranslations("Dashboard.myDay"),
    supabase
      .from("tasks")
      .select(
        "id, title, due_date, projects(name), task_assignees!inner(profile_id)",
      )
      .eq("task_assignees.profile_id", userId)
      .neq("status", "done")
      .lte("due_date", day)
      .order("due_date")
      // a guard against a runaway query, not a page size
      .limit(500),
  ]);
  const tasks = ok(res).data ?? [];
  if (tasks.length === 0) return null;
  const date = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  return (
    <section className="bg-card flex flex-col gap-3 rounded-2xl border p-5">
      <div>
        <h2 className="font-semibold">
          {t("title")}{" "}
          <span className="text-muted-foreground font-normal">
            {tasks.length}
          </span>
        </h2>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>
      <ul className="-me-2 max-h-96 divide-y overflow-y-auto pe-2">
        {tasks.map((x) => {
          const late = x.due_date !== null && x.due_date < day;
          return (
            <li key={x.id}>
              <Link
                href={`/tasks/${x.id}`}
                className="hover:bg-muted/40 -mx-5 flex items-center gap-3 px-5 py-2.5 text-sm transition-colors"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    <bdi>{x.title}</bdi>
                  </span>
                  {x.projects?.name && (
                    <span className="text-muted-foreground block truncate text-xs">
                      <bdi>{x.projects.name}</bdi>
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                    late
                      ? "bg-destructive/15 text-destructive"
                      : "bg-muted text-foreground",
                  )}
                >
                  {late && x.due_date ? date(x.due_date) : t("today")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
