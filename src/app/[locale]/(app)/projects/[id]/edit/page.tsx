import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { ProjectForm } from "../../project-form";
import { getProjectFormOptions } from "../../form-data";
import { colorOf } from "../../constants";
import { deleteProject } from "../../actions";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const access = await getAccess();
  if (!can(access, "manage_projects")) redirect(`/${locale}/projects`);

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, name, client_id, status, due_date, start_date, kind, scope, drive_url, is_sensitive, color, project_members(profile_id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!project) notFound();
  const t = await getTranslations("Projects");
  const { clients, people } = await getProjectFormOptions();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("editTitle")} sub={project.name} />
      <ProjectForm
        clients={clients}
        people={people}
        isOwner={access?.role === "owner"}
        initial={{
          id: project.id,
          name: project.name,
          client_id: project.client_id,
          status: project.status,
          due_date: project.due_date,
          start_date: project.start_date,
          kind: project.kind,
          scope: project.scope,
          drive_url: project.drive_url,
          is_sensitive: project.is_sensitive,
          color: colorOf(project.id, project.color),
          memberIds: project.project_members.map((m) => m.profile_id),
        }}
      />
      {access?.role === "owner" && (
        <form
          action={deleteProject}
          className="flex max-w-xl flex-col gap-2 border-t pt-5"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="id" value={project.id} />
          <p className="text-muted-foreground text-sm">{t("deleteHint")}</p>
          <ConfirmButton size="pill" className="self-start">
            {t("delete")}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
