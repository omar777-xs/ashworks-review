import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Stack } from "@/components/initials";
import { cn } from "@/lib/utils";
import type { BoardTask } from "./board";
import { PriorityPill } from "./priority-pill";
import { Joined } from "@/components/bidi";

const th =
  "px-4 py-3 text-start text-[0.7rem] font-medium tracking-wider uppercase";
const td = "px-4 py-3";

/** The same tasks as the board, as one table. Scrolls sideways on phones. */
export async function TaskList({
  tasks,
  today,
}: {
  tasks: BoardTask[];
  today: string;
}) {
  const t = await getTranslations("Tasks");
  return (
    <>
      <div className="bg-card relative overflow-x-auto rounded-2xl border">
        <table className="stack-table w-full min-w-[44rem] text-sm">
          <thead className="text-muted-foreground border-b">
            <tr>
              <th className={th}>{t("name")}</th>
              <th className={th}>{t("project")}</th>
              <th className={th}>{t("assignees")}</th>
              <th className={th}>{t("status")}</th>
              <th className={th}>{t("priority")}</th>
              <th className={th}>{t("dueDate")}</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((x) => (
              <tr key={x.id} className="border-b last:border-0">
                <td className={td}>
                  <Link
                    href={`/tasks/${x.id}`}
                    className="font-medium hover:underline"
                  >
                    {x.title}
                  </Link>
                </td>
                <td
                  data-label={t("project")}
                  className={cn(td, "text-muted-foreground")}
                >
                  {<Joined parts={[x.client, x.project]} />}
                </td>
                <td data-label={t("assignees")} className={td}>
                  {x.people.length ? <Stack people={x.people} /> : "—"}
                </td>
                <td data-label={t("status")} className={td}>
                  {t(`statuses.${x.status}`)}
                </td>
                <td data-label={t("priority")} className={td}>
                  <PriorityPill
                    priority={x.priority}
                    label={t(`priorities.${x.priority}`)}
                  />
                </td>
                <td
                  data-label={t("dueDate")}
                  className={cn(
                    td,
                    "whitespace-nowrap tabular-nums",
                    x.due &&
                      x.due < today &&
                      x.status !== "done" &&
                      "text-destructive",
                  )}
                >
                  {x.dueLabel ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
