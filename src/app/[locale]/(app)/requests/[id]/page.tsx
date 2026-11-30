import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { UUID } from "../../tasks/constants";
import { RequestForm } from "../request-form";
import { getRequestOptions } from "../form-data";
import { convertToTask, deleteRequest } from "../actions";
import { isStaffKind } from "../constants";
import { StaffRequest } from "../staff-request";

export default async function EditRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const access = await getAccess();
  if (!access) redirect(`/${locale}`);
  const manage = can(access, "manage_requests");
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: r }, t, opts, sp] = await Promise.all([
    supabase
      .from("requests")
      .select(
        "id, title, body, kind, status, priority, client_id, project_id, assigned_to, task_id, reply, starts_on, ends_on, created_at, created_by",
      )
      .eq("id", id)
      .maybeSingle(),
    getTranslations("Requests"),
    getRequestOptions(),
    searchParams,
  ]);
  if (!r) notFound();

  if (isStaffKind(r.kind)) {
    // A complaint never carries its author's name.
    const author =
      r.kind === "complaint" || !r.created_by
        ? t("anonymous")
        : ((
            await supabase
              .from("profiles")
              .select("full_name, email")
              .eq("id", r.created_by)
              .maybeSingle()
          ).data?.full_name ?? "—");
    return (
      <StaffRequest
        r={r}
        author={author}
        canAnswer={manage}
        locale={locale}
        failed={!!sp.e}
      />
    );
  }
  if (access.role === "employee") notFound();
  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={r.id} />
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("editTitle")} sub={r.title} />
      {sp.e && (
        <p role="alert" className="text-destructive text-sm">
          {t("convertFailed")}
        </p>
      )}
      {/* A follow-up person without manage_requests can read the request but not change it. */}
      <fieldset disabled={!manage} className="contents">
        <RequestForm {...opts} initial={r} />
      </fieldset>
      <div
        className="flex max-w-xl flex-col gap-3 border-t pt-5"
        hidden={!manage && !r.task_id}
      >
        {r.task_id ? (
          <Link
            href={`/tasks/${r.task_id}`}
            className={`${buttonVariants({ variant: "outline", size: "pill" })} self-start`}
          >
            {t("openTask")}
          </Link>
        ) : !manage ? null : (
          <form action={convertToTask} className="flex flex-col gap-2">
            {hidden}
            <p className="text-muted-foreground text-sm">{t("convertHint")}</p>
            <Button
              type="submit"
              variant="outline"
              size="pill"
              className="self-start"
              disabled={!r.project_id}
            >
              {t("convert")}
            </Button>
          </form>
        )}
        {manage && (
          <form action={deleteRequest}>
            {hidden}
            <ConfirmButton size="pill">{t("delete")}</ConfirmButton>
          </form>
        )}
      </div>
    </div>
  );
}
