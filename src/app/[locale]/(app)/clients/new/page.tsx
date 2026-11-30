import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { PageHeader } from "@/components/page-header";
import { ClientForm } from "../client-form";

export default async function NewClientPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!can(await getAccess(), "manage_clients")) redirect(`/${locale}/clients`);
  const t = await getTranslations("Clients");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("newTitle")} />
      <ClientForm />
    </div>
  );
}
