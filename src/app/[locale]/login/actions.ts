"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";

// Signing in happens in the browser (login-form.tsx), so each person's own address counts
// against Supabase's sign-in limit.

export async function signOut(formData: FormData) {
  const requested = String(formData.get("locale") ?? "");
  const locale =
    routing.locales.find((l) => l === requested) ?? routing.defaultLocale;
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${locale}/login`);
}
