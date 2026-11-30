"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";
import { flash } from "@/lib/flash";
import { routing } from "@/i18n/routing";
import {
  CAUSES,
  PRIORITIES,
  REPEATS,
  STATUSES,
  UUID,
  type TaskPriority,
  type TaskStatus,
} from "./constants";

export type TaskFormState = {
  error: "invalid" | "forbidden" | "failed" | null;
};

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
const localeOf = (f: FormData) =>
  routing.locales.find((l) => l === f.get("locale")) ?? routing.defaultLocale;
const refresh = () => revalidatePath("/[locale]/tasks", "layout");

/** Board move. The database rules (RLS + trigger) decide; we just report the result. */
/**
 * Moves a card on the board: to another column (status), to a place in its column (position),
 * or both. Without a position the database puts the card at the top of its new column.
 */
export async function moveTask(
  id: string,
  to: { status?: TaskStatus; position?: number },
): Promise<{ ok: boolean }> {
  const { status, position } = to;
  if (
    !UUID.test(id) ||
    (status === undefined && position === undefined) ||
    (status !== undefined && !STATUSES.includes(status)) ||
    (position !== undefined && !Number.isFinite(position)) ||
    !(await getAccess())
  )
    return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ status, position })
    .eq("id", id)
    .select("id");
  refresh();
  return { ok: !error && (data?.length ?? 0) > 0 };
}

export async function saveTask(
  _prev: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const locale = localeOf(formData);
  if (!can(await getAccess(), "manage_tasks")) return { error: "forbidden" };

  const title = text(formData.get("title"), 160);
  const projectId = text(formData.get("project_id"), 36);
  const priority = text(formData.get("priority"), 10) as TaskPriority;
  const due = text(formData.get("due_date"), 10);
  const drive = text(formData.get("drive_url"), 500);
  const typeId = text(formData.get("task_type_id"), 36);
  const repeat = text(formData.get("repeat"), 10);
  const valid = (u: string) => {
    try {
      return ["http:", "https:"].includes(new URL(u).protocol);
    } catch {
      return false;
    }
  };
  if (
    !title ||
    !UUID.test(projectId) ||
    !PRIORITIES.includes(priority) ||
    (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) ||
    (drive && !valid(drive)) ||
    // every task needs a type (it decides the points)
    !UUID.test(typeId) ||
    (repeat && !REPEATS.some((r) => r === repeat))
  )
    return { error: "invalid" };

  const values = {
    title,
    project_id: projectId,
    priority,
    due_date: due || null,
    drive_url: drive || null,
    task_type_id: typeId || null,
    // the database sets the date of the next copy (trigger tasks_repeat_schedule)
    repeat: REPEATS.find((r) => r === repeat) ?? null,
    description: text(formData.get("description"), 4000) || null,
  };
  const people = [...new Set(formData.getAll("assignees").map(String))].filter(
    (p) => UUID.test(p),
  );
  const supabase = await createClient();
  const id = text(formData.get("id"), 36);
  let taskId = id;
  if (id) {
    const { error } = await supabase.from("tasks").update(values).eq("id", id);
    if (error) return { error: "failed" };
  } else {
    const { data, error } = await supabase
      .from("tasks")
      .insert(values)
      .select("id")
      .single();
    if (error || !data) return { error: "failed" };
    taskId = data.id;
  }

  const fail = async (): Promise<TaskFormState> => {
    if (!id) await supabase.from("tasks").delete().eq("id", taskId);
    return { error: "failed" };
  };
  const { data: cur } = await supabase
    .from("task_assignees")
    .select("profile_id")
    .eq("task_id", taskId);
  const have = new Set((cur ?? []).map((r) => r.profile_id));
  const drop = [...have].filter((p) => !people.includes(p));
  const add = people.filter((p) => !have.has(p));
  if (
    drop.length &&
    (
      await supabase
        .from("task_assignees")
        .delete()
        .eq("task_id", taskId)
        .in("profile_id", drop)
    ).error
  )
    return fail();
  if (
    add.length &&
    (
      await supabase
        .from("task_assignees")
        .insert(add.map((profile_id) => ({ task_id: taskId, profile_id })))
    ).error
  )
    return fail();

  await flash("saved");
  refresh();
  redirect(`/${locale}/tasks/${taskId}`);
}

/** Review: approve (needs approve_tasks) or request changes (needs manage_tasks). Round and phase are set by hand. */
export async function reviewTask(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const approved = formData.get("decision") === "approved";
  // Asking for changes needs a reason: only rounds caused by the employee lower their points.
  const cause = CAUSES.find((c) => c === formData.get("cause")) ?? null;
  const back =
    formData.get("back") === "approvals"
      ? `/${locale}/approvals`
      : `/${locale}/tasks/${id}`;
  if (!UUID.test(id)) redirect(`/${locale}/tasks`);
  const access = await getAccess();
  if (
    !can(access, approved ? "approve_tasks" : "manage_tasks") ||
    (!approved && !cause)
  )
    redirect(`${back}?e=${approved ? 1 : "cause"}`);

  const supabase = await createClient();
  const { data: task } = await supabase
    .from("tasks")
    .select("review_round, review_phase")
    .eq("id", id)
    .single();
  const { error } = task
    ? await supabase
        .from("tasks")
        .update({ status: approved ? "done" : "changes_requested" })
        .eq("id", id)
    : { error: true };
  if (error || !task) redirect(`${back}?e=1`);

  ok(
    await supabase.from("task_reviews").insert({
      task_id: id,
      round: Math.max(task.review_round, 1),
      phase: task.review_phase,
      decision: approved ? "approved" : "changes_requested",
      cause: approved ? null : cause,
      comment: text(formData.get("comment"), 2000) || null,
    }),
  );
  await flash("saved");
  refresh();
  redirect(back);
}

export async function setReviewMeta(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const round = Number(formData.get("round")),
    phase = Number(formData.get("phase"));
  // Managers only; the database refuses the same change from anyone else (guard_task_update).
  const valid =
    can(await getAccess(), "manage_tasks") &&
    UUID.test(id) &&
    Number.isInteger(round) &&
    round >= 0 &&
    round <= 10 &&
    Number.isInteger(phase) &&
    phase >= 1 &&
    phase <= 4;
  const saved =
    valid &&
    !(
      await (
        await createClient()
      )
        .from("tasks")
        .update({ review_round: round, review_phase: phase })
        .eq("id", id)
    ).error;
  if (saved) await flash("saved");
  refresh();
  redirect(`/${locale}/tasks/${id}${saved ? "" : "?e=1"}`);
}

/** Comment on a task. The database decides who may (assignees, owners, admins with manage_tasks). */
export async function addComment(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const body = text(formData.get("body"), 2000);
  const back = `/${locale}/tasks/${id}`;
  if (!UUID.test(id) || !(await getAccess())) redirect(`/${locale}/tasks`);
  if (!body) redirect(`${back}?e=1#comments`);
  const supabase = await createClient();
  const { error } = await supabase
    .from("task_comments")
    .insert({ task_id: id, body });
  if (!error) await flash("saved");
  refresh();
  redirect(`${back}${error ? "?e=1" : ""}#comments`);
}

/** Authors delete their own comments; owners can delete any (the database enforces it). */
export async function deleteComment(formData: FormData) {
  const locale = localeOf(formData);
  const task = text(formData.get("task_id"), 36);
  const comment = text(formData.get("id"), 36);
  if (!UUID.test(task) || !UUID.test(comment) || !(await getAccess()))
    redirect(`/${locale}/tasks`);
  const supabase = await createClient();
  ok(await supabase.from("task_comments").delete().eq("id", comment));
  await flash("deleted");
  refresh();
  redirect(`/${locale}/tasks/${task}#comments`);
}

/**
 * A new task type and its points, added from the task form by owners and admins
 * with manage_tasks (RLS enforces the same). One name serves both languages; owners still edit
 * names, points and active state in Settings.
 */
export async function addTaskType(
  name: string,
  points: number,
): Promise<
  { id: string; points: number } | { error: "invalid" | "forbidden" | "failed" }
> {
  if (!can(await getAccess(), "manage_tasks")) return { error: "forbidden" };
  const clean = String(name ?? "")
    .trim()
    .slice(0, 40);
  // Same bounds as the Settings form.
  if (!clean || !Number.isFinite(points) || points <= 0 || points >= 100)
    return { error: "invalid" };
  const { data, error } = await (
    await createClient()
  )
    .from("task_types")
    .insert({ name_ar: clean, name_en: clean, points, sort: 99 })
    .select("id, points")
    .single();
  if (error || !data) return { error: "failed" };
  revalidatePath("/[locale]/settings", "layout");
  return data;
}

/**
 * A named link delivered on a task ("Photography", "Social"...). Any http(s) address. The database
 * decides who may add one (the people who can comment) and stamps the author, time and round.
 */
export async function addLink(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  const label = text(formData.get("label"), 60);
  const url = text(formData.get("url"), 500);
  if (!UUID.test(id) || !(await getAccess())) redirect(`/${locale}/tasks`);
  const back = `/${locale}/tasks/${id}`;
  // Same rule as the database check on task_links.url.
  if (!label || !/^https?:\/\/\S+$/.test(url)) redirect(`${back}?e=link#links`);
  const supabase = await createClient();
  const { error } = await supabase
    .from("task_links")
    .insert({ task_id: id, label, url });
  if (!error) await flash("saved");
  refresh();
  revalidatePath("/[locale]/projects", "layout");
  redirect(`${back}${error ? "?e=1" : ""}#links`);
}

/** Authors delete their own links; owners can delete any (the database enforces it). */
export async function deleteLink(formData: FormData) {
  const locale = localeOf(formData);
  const task = text(formData.get("id"), 36);
  const link = text(formData.get("link_id"), 36);
  if (!UUID.test(task) || !UUID.test(link) || !(await getAccess()))
    redirect(`/${locale}/tasks`);
  const supabase = await createClient();
  ok(await supabase.from("task_links").delete().eq("id", link));
  await flash("deleted");
  refresh();
  revalidatePath("/[locale]/projects", "layout");
  redirect(`/${locale}/tasks/${task}#links`);
}

export async function deleteTask(formData: FormData) {
  const locale = localeOf(formData);
  const id = text(formData.get("id"), 36);
  if (can(await getAccess(), "manage_tasks") && UUID.test(id)) {
    ok(await (await createClient()).from("tasks").delete().eq("id", id));
    await flash("deleted");
  }
  refresh();
  redirect(`/${locale}/tasks`);
}
