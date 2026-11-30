"use server";

import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";

/** Mark every unread notification as read (RLS limits this to the signed-in user's own). */
export async function markAllRead() {
  if (!(await getAccess())) return;
  const supabase = await createClient();
  ok(
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .is("read_at", null),
  );
  revalidatePath("/[locale]", "layout");
}
