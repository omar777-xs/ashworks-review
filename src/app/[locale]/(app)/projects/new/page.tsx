import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { PageHeader } from "@/components/page-header";
import { ProjectForm } from "../project-form";
import { getProjectFormOptions } from "../form-data";

export default async function NewProjectPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const access = await getAccess();
  if (!can(access, "manage_projects")) redirect(`/${locale}/projects`);
  const [t, { clients, people }] = await Promise.all([
    getTranslations("Projects"),
    getProjectFormOptions(),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("newTitle")} />
      <ProjectForm
        clients={clients}
        people={people}
        isOwner={access?.role === "owner"}
      />
    </div>
  );
}
