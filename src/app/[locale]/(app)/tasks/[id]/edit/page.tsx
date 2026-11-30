import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { TaskForm } from "../../task-form";
import { getTaskFormOptions } from "../../form-data";
import { deleteTask } from "../../actions";
import { UUID } from "../../constants";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!can(await getAccess(), "manage_tasks")) redirect(`/${locale}/tasks`);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: task }, t, { projects, people, types }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, project_id, priority, due_date, drive_url, description, task_type_id, repeat, task_assignees(profile_id)",
      )
      .eq("id", id)
      .maybeSingle(),
    getTranslations("Tasks"),
    getTaskFormOptions(),
  ]);
  if (!task) notFound();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("editTitle")}</h1>
      <TaskForm
        projects={projects}
        people={people}
        types={types}
        initial={{
          ...task,
          assigneeIds: task.task_assignees.map((a) => a.profile_id),
        }}
      />
      <form action={deleteTask} className="border-t pt-6">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={task.id} />
        <ConfirmButton>{t("delete")}</ConfirmButton>
      </form>
    </div>
  );
}
