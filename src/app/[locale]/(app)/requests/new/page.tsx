import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { PageHeader } from "@/components/page-header";
import { RequestForm } from "../request-form";
import { getRequestOptions } from "../form-data";

export default async function NewRequestPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!can(await getAccess(), "manage_requests")) redirect(`/${locale}`);
  const [t, opts] = await Promise.all([
    getTranslations("Requests"),
    getRequestOptions(),
  ]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("newTitle")} />
      <RequestForm {...opts} />
    </div>
  );
}
