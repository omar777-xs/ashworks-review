import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";

export async function getTaskFormOptions() {
  const supabase = await createClient();
  const [projects, people, types] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name")
      .neq("status", "archived")
      .order("name")
      .limit(200),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("is_active", true)
      .order("full_name")
      .limit(200),
    supabase
      .from("task_types")
      .select("id, name_ar, name_en, points, is_active")
      .order("sort")
      .limit(50),
  ]);
  return {
    projects: ok(projects).data ?? [],
    types: ok(types).data ?? [],
    people: (ok(people).data ?? []).map((p) => ({
      id: p.id,
      name: p.full_name || p.email || "—",
    })),
  };
}
