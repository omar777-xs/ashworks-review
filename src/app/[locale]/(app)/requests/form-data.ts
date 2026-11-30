import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";

export async function getRequestOptions() {
  const supabase = await createClient();
  const [clients, projects, people] = await Promise.all([
    supabase.from("clients").select("id, name").order("name").limit(500),
    supabase
      .from("projects")
      .select("id, name")
      .neq("status", "archived")
      .order("name")
      .limit(200),
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .eq("is_active", true)
      .in("role", ["owner", "admin"])
      .order("full_name")
      .limit(50),
  ]);
  return {
    clients: ok(clients).data ?? [],
    projects: ok(projects).data ?? [],
    people: (ok(people).data ?? []).map((p) => ({
      id: p.id,
      name: p.full_name || p.email || "—",
    })),
  };
}
