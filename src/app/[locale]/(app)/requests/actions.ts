"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { ok } from "@/lib/db";
import { routing } from "@/i18n/routing";
import { PRIORITIES, UUID, type TaskPriority } from "../tasks/constants";
import { isDate } from "../attendance/constants";
import {
  KINDS,
  STAFF_KINDS,
  STATUSES,
  type RequestKind,
  type RequestStatus,
} from "./constants";

export type RequestFormState = {
  error: "invalid" | "forbidden" | "failed" | null;
};

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
const uuidOrNull = (v: FormDataEntryValue | null) =>
  UUID.test(text(v, 36)) ? text(v, 36) : null;
const localeOf = (f: FormData) =>
  routing.locales.find((l) => l === f.get("locale")) ?? routing.defaultLocale;
const refresh = () => revalidatePath("/[locale]/requests", "layout");

export async function saveRequest(
  _prev: RequestFormState,
  formData: FormData,
): Promise<RequestFormState> {
  const locale = localeOf(formData);
  if (!can(await getAccess(), "manage_requests")) return { error: "forbidden" };
  const title = text(formData.get("title"), 160);
  const kind = text(formData.get("kind"), 10) as RequestKind;
  const status = text(formData.get("status"), 12) as RequestStatus;
  const priority = text(formData.get("priority"), 10) as TaskPriority;
  if (
    !title ||
    !KINDS.includes(kind) ||
    !STATUSES.includes(status) ||
    !PRIORITIES.includes(priority)
  )
    return { error: "invalid" };

  const values = {
    title,
    kind,
    status,
    priority,
    body: text(formData.get("body"), 4000) || null,
    client_id: uuidOrNull(formData.get("client_id")),
    project_id: uuidOrNull(formData.get("project_id")),
    assigned_to: uuidOrNull(formData.get("assigned_to")),
  };
  const supabase = await createClient();
  const id = text(formData.get("id"), 36);
  const { error } =
    id && UUID.test(id)
      ? await supabase.from("requests").update(values).eq("id", id)
      : await supabase.from("requests").insert(values);
  if (error) return { error: "failed" };
  await flash("saved");
  refresh();
  redirect(`/${locale}/requests`);
}

/** Creates a task from the request (needs manage_tasks) and links them. The request must have a project. */
export async function convertToTask(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const back = `/${locale}/requests/${id}`;
  if (!UUID.test(id)) redirect(`/${locale}/requests`);
  if (!can(await getAccess(), "manage_tasks")) redirect(`${back}?e=1`);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("requests")
    .select("title, body, priority, project_id, task_id, assigned_to")
    .eq("id", id)
    .single();
  if (!r || r.task_id || !r.project_id) redirect(`${back}?e=1`);

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      title: r.title,
      description: r.body,
      priority: r.priority,
      project_id: r.project_id,
    })
    .select("id")
    .single();
  if (error || !task) redirect(`${back}?e=1`);
  const assigned =
    !r.assigned_to ||
    !(
      await supabase
        .from("task_assignees")
        .insert({ task_id: task.id, profile_id: r.assigned_to })
    ).error;
  const { data: linked } = await supabase
    .from("requests")
    .update({ task_id: task.id, status: "in_progress" })
    .eq("id", id)
    .is("task_id", null)
    .select("id");
  if (!assigned || !linked?.length) {
    await supabase.from("tasks").delete().eq("id", task.id);
    redirect(`${back}?e=1`);
  }
  await flash("saved");
  refresh();
  revalidatePath("/[locale]/tasks", "layout");
  // The new task has no type yet; the edit form asks for one.
  redirect(`/${locale}/tasks/${task.id}/edit`);
}

export async function deleteRequest(formData: FormData) {
  const locale = localeOf(formData);
  if (can(await getAccess(), "manage_requests")) {
    ok(
      await (
        await createClient()
      )
        .from("requests")
        .delete()
        .eq("id", text(formData.get("id"), 36)),
    );
    await flash("deleted");
  }
  refresh();
  redirect(`/${locale}/requests`);
}

// ---------- employee requests ----------

export type StaffRequestState = {
  error: "invalid" | "failed" | null;
  done: boolean;
};

/** Anyone active files a leave, raise, tools or complaint request for themselves. */
export async function fileRequest(
  _prev: StaffRequestState,
  formData: FormData,
): Promise<StaffRequestState> {
  if (!(await getAccess())) return { error: "failed", done: false };
  const kind = STAFF_KINDS.find((k) => k === formData.get("kind"));
  const title = text(formData.get("title"), 160);
  const startsOn = text(formData.get("starts_on"), 10);
  const endsOn = text(formData.get("ends_on"), 10);
  const leave = kind === "leave";
  if (
    !kind ||
    !title ||
    (leave && (!isDate(startsOn) || !isDate(endsOn) || endsOn < startsOn))
  )
    return { error: "invalid", done: false };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { error } = await supabase.from("requests").insert({
    kind,
    title,
    body: text(formData.get("body"), 4000) || null,
    // The database drops the name from a complaint before saving it.
    created_by: kind === "complaint" ? null : (claims?.claims.sub ?? null),
    starts_on: leave ? startsOn : null,
    ends_on: leave ? endsOn : null,
  });
  if (error) return { error: leave ? "invalid" : "failed", done: false };
  refresh();
  return { error: null, done: true };
}

/** Owners and admins with manage_requests set the status of an employee request and reply. */
export async function answerRequest(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const status = STATUSES.find((s) => s === formData.get("status"));
  if (!UUID.test(id)) redirect(`/${locale}/requests`);
  if (!can(await getAccess(), "manage_requests") || !status)
    redirect(`/${locale}/requests/${id}?e=1`);
  const supabase = await createClient();
  ok(
    await supabase
      .from("requests")
      .update({ status, reply: text(formData.get("reply"), 2000) || null })
      .eq("id", id),
  );
  await flash("saved");
  refresh();
  redirect(`/${locale}/requests/${id}`);
}
