"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { routing } from "@/i18n/routing";
import { UUID } from "../tasks/constants";

// Owners and admins post and delete announcements (the database enforces the same).

const localeOf = (f: FormData) =>
  routing.locales.find((l) => l === f.get("locale")) ?? routing.defaultLocale;

async function isStaff() {
  const access = await getAccess();
  return !!access && access.role !== "employee";
}

export async function postAnnouncement(formData: FormData) {
  const locale = localeOf(formData);
  const title = String(formData.get("title") ?? "")
    .trim()
    .slice(0, 160);
  const body = String(formData.get("body") ?? "")
    .trim()
    .slice(0, 4000);
  if (!(await isStaff()) || !title) redirect(`/${locale}/announcements?e=1`);

  const supabase = await createClient();
  ok(
    await supabase.from("announcements").insert({ title, body: body || null }),
  );
  await flash("saved");
  revalidatePath("/[locale]", "layout");
  redirect(`/${locale}/announcements`);
}

export async function deleteAnnouncement(formData: FormData) {
  const locale = localeOf(formData);
  const id = String(formData.get("id") ?? "");
  if (!(await isStaff()) || !UUID.test(id))
    redirect(`/${locale}/announcements`);

  const supabase = await createClient();
  ok(await supabase.from("announcements").delete().eq("id", id));
  await flash("deleted");
  revalidatePath("/[locale]", "layout");
  redirect(`/${locale}/announcements`);
}
