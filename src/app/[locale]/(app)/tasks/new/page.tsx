import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { TaskForm } from "../task-form";
import { getTaskFormOptions } from "../form-data";

export default async function NewTaskPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!can(await getAccess(), "manage_tasks")) redirect(`/${locale}/tasks`);
  const [t, { projects, people, types }] = await Promise.all([
    getTranslations("Tasks"),
    getTaskFormOptions(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("newTitle")}</h1>
      <TaskForm projects={projects} people={people} types={types} />
    </div>
  );
}
