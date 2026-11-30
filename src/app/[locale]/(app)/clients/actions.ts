"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { routing } from "@/i18n/routing";
import { UUID } from "../tasks/constants";

export type ClientFormState = {
  error: "invalid" | "forbidden" | "failed" | null;
};

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

// Same rule as the database check on drive_url: starts with http:// or https://, no spaces.
const isHttpUrl = (v: string) => /^https?:\/\/\S+$/.test(v);

const localeOf = (formData: FormData) => {
  const l = String(formData.get("locale") ?? "");
  return routing.locales.find((x) => x === l) ?? routing.defaultLocale;
};

export async function saveClient(
  _prev: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  const locale = localeOf(formData);
  const access = await getAccess();
  if (!can(access, "manage_clients")) return { error: "forbidden" };

  const id = String(formData.get("id") ?? "");
  const name = text(formData.get("name"), 120);
  const strategy = text(formData.get("strategy_url"), 500);
  const branding = text(formData.get("branding_url"), 500);
  const drive = text(formData.get("drive_url"), 500);
  const links = [strategy, branding, drive];
  if ((id && !UUID.test(id)) || !name || links.some((l) => l && !isHttpUrl(l)))
    return { error: "invalid" };

  const values = {
    name,
    strategy_url: strategy || null,
    branding_url: branding || null,
    drive_url: drive || null,
  };
  // Contact details and internal notes live in client_private (owners and admins only).
  const contact = {
    contact_name: text(formData.get("contact_name"), 120) || null,
    contact_phone: text(formData.get("contact_phone"), 40) || null,
    notes: text(formData.get("notes"), 2000) || null,
  };

  const supabase = await createClient();
  let clientId = id;
  if (id) {
    const { error } = await supabase
      .from("clients")
      .update(values)
      .eq("id", id);
    if (error) return { error: "failed" };
  } else {
    const { data, error } = await supabase
      .from("clients")
      .insert(values)
      .select("id")
      .single();
    if (error || !data) return { error: "failed" };
    clientId = data.id;
  }

  const { error } = await supabase
    .from("client_private")
    .upsert({ client_id: clientId, ...contact });
  if (error) {
    // A new client is removed again, so a retry does not create it twice.
    if (!id) await supabase.from("clients").delete().eq("id", clientId);
    return { error: "failed" };
  }

  await flash("saved");
  revalidatePath(`/${locale}/clients`);
  redirect(`/${locale}/clients`);
}

export async function deleteClient(formData: FormData) {
  const locale = localeOf(formData);
  const access = await getAccess();
  if (access?.role !== "owner") redirect(`/${locale}/clients`);

  const supabase = await createClient();
  // Fails (restrict) while the client still has projects: nothing is lost by accident.
  const id = String(formData.get("id") ?? "");
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) redirect(`/${locale}/clients/${id}/edit?e=1`);
  await flash("deleted");
  revalidatePath(`/${locale}/clients`);
  redirect(`/${locale}/clients`);
}
