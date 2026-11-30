import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { ClientForm } from "../../client-form";
import { deleteClient } from "../../actions";

export default async function EditClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const [{ locale, id }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const access = await getAccess();
  if (!can(access, "manage_clients")) redirect(`/${locale}/clients`);

  const supabase = await createClient();
  const [{ data: client }, t] = await Promise.all([
    supabase
      .from("clients")
      .select(
        "id, name, strategy_url, branding_url, drive_url, client_private(contact_name, contact_phone, notes)",
      )
      .eq("id", id)
      .maybeSingle(),
    getTranslations("Clients"),
  ]);
  if (!client) notFound();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("editTitle")} sub={client.name} />
      <ClientForm
        initial={{
          id: client.id,
          name: client.name,
          strategy_url: client.strategy_url,
          branding_url: client.branding_url,
          drive_url: client.drive_url,
          contact_name: client.client_private?.contact_name ?? null,
          contact_phone: client.client_private?.contact_phone ?? null,
          notes: client.client_private?.notes ?? null,
        }}
      />
      {access?.role === "owner" && (
        <form
          action={deleteClient}
          className="flex max-w-xl flex-col gap-2 border-t pt-5"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="id" value={client.id} />
          <p
            role={sp.e ? "alert" : undefined}
            className={`text-sm ${sp.e ? "text-destructive" : "text-muted-foreground"}`}
          >
            {sp.e ? t("deleteFailed") : t("deleteHint")}
          </p>
          <ConfirmButton size="pill" className="self-start">
            {t("delete")}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
