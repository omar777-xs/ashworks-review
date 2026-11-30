"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";
import { flash } from "@/lib/flash";
import { routing } from "@/i18n/routing";

export type ProjectFormState = {
  error: "invalid" | "forbidden" | "failed" | null;
};

import { UUID } from "../tasks/constants";
import {
  PROJECT_STATUSES,
  isColor,
  type ProjectStatus as Status,
} from "./constants";

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

const localeOf = (formData: FormData) => {
  const l = String(formData.get("locale") ?? "");
  return routing.locales.find((x) => x === l) ?? routing.defaultLocale;
};

export async function saveProject(
  _prev: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const locale = localeOf(formData);
  const access = await getAccess();
  if (!can(access, "manage_projects")) return { error: "forbidden" };

  const name = text(formData.get("name"), 120);
  const clientId = text(formData.get("client_id"), 36);
  const status = text(formData.get("status"), 20) as Status;
  const due = text(formData.get("due_date"), 10);
  const drive = text(formData.get("drive_url"), 500);
  const color = text(formData.get("color"), 7).toLowerCase();
  const start = text(formData.get("start_date"), 10);
  if (
    !name ||
    !UUID.test(clientId) ||
    !PROJECT_STATUSES.includes(status) ||
    (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) ||
    (start && !/^\d{4}-\d{2}-\d{2}$/.test(start)) ||
    (color && !isColor(color)) ||
    (drive && !/^https?:\/\/\S+$/.test(drive))
  )
    return { error: "invalid" };

  const memberIds = [...new Set(formData.getAll("members").map(String))].filter(
    (m) => UUID.test(m),
  );

  const values = {
    name,
    client_id: clientId,
    status,
    due_date: due || null,
    // Left out when empty: the database default (today, Cairo) applies to a new project.
    ...(start ? { start_date: start } : {}),
    kind: text(formData.get("kind"), 60) || null,
    scope: text(formData.get("scope"), 2000) || null,
    drive_url: drive || null,
    // Only owners set the colour or make a project sensitive; the database enforces both.
    ...(access?.role === "owner"
      ? {
          color: color || null,
          is_sensitive: formData.get("is_sensitive") === "on",
        }
      : {}),
  };

  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  let projectId = id;

  if (id) {
    const { error } = await supabase
      .from("projects")
      .update(values)
      .eq("id", id);
    if (error) return { error: "failed" };
  } else {
    const { data, error } = await supabase
      .from("projects")
      .insert(values)
      .select("id")
      .single();
    if (error || !data) return { error: "failed" };
    projectId = data.id;
  }

  // A new project is removed again when its members cannot be saved, so a retry does not duplicate it.
  const fail = async (): Promise<ProjectFormState> => {
    if (!id) await supabase.from("projects").delete().eq("id", projectId);
    return { error: "failed" };
  };
  // Sync members: remove the ones unticked, add the new ones.
  const { data: current } = await supabase
    .from("project_members")
    .select("profile_id")
    .eq("project_id", projectId);
  const existing = new Set((current ?? []).map((m) => m.profile_id));
  const toRemove = [...existing].filter((m) => !memberIds.includes(m));
  const toAdd = memberIds.filter((m) => !existing.has(m));
  if (toRemove.length) {
    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", projectId)
      .in("profile_id", toRemove);
    if (error) return fail();
  }
  if (toAdd.length) {
    const { error } = await supabase
      .from("project_members")
      .insert(
        toAdd.map((profile_id) => ({ project_id: projectId, profile_id })),
      );
    if (error) return fail();
  }

  await flash("saved");
  revalidatePath(`/${locale}/projects`);
  redirect(`/${locale}/projects`);
}

export async function deleteProject(formData: FormData) {
  const locale = localeOf(formData);
  const access = await getAccess();
  if (access?.role !== "owner") redirect(`/${locale}/projects`);

  const supabase = await createClient();
  ok(
    await supabase
      .from("projects")
      .delete()
      .eq("id", String(formData.get("id") ?? "")),
  );
  await flash("deleted");
  revalidatePath(`/${locale}/projects`);
  redirect(`/${locale}/projects`);
}
