import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";

/** Options for the project form: all clients and all active people. */
export async function getProjectFormOptions() {
  const supabase = await createClient();
  const [clients, people] = await Promise.all([
    supabase.from("clients").select("id, name").order("name").limit(500),
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .eq("is_active", true)
      .order("full_name")
      .limit(200),
  ]);
  return {
    clients: ok(clients).data ?? [],
    people: (ok(people).data ?? []).map((p) => ({
      id: p.id,
      name: p.full_name || p.email || "—",
      role: p.role,
    })),
  };
}
