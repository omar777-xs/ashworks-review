"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { accountError, type AccountError } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";
import { ok } from "@/lib/db";
import { flash, type FlashKind } from "@/lib/flash";
import { UUID } from "../tasks/constants";
import { PERMISSIONS, ROLES, SCORE_RULES } from "./constants";

export type NewAccountState = {
  error: AccountError | null;
  created: string | null; // the new account's email, shown in the success line
};

/**
 * New account with a first password. Owners create any role; admins with manage_users create
 * employees and admins (the database function enforces the same rules).
 */
export async function createAccount(
  _prev: NewAccountState,
  formData: FormData,
): Promise<NewAccountState> {
  const access = await getAccess();
  const role = ROLES.find((r) => r === formData.get("role"));
  if (
    !can(access, "manage_users") ||
    !role ||
    (role === "owner" && access?.role !== "owner")
  )
    return { error: "forbidden", created: null };

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_account", {
    p_email: email,
    p_password: String(formData.get("password") ?? ""),
    p_full_name: String(formData.get("full_name") ?? ""),
    p_role: role,
  });
  if (error) return { error: accountError(error.message), created: null };
  revalidatePath("/[locale]", "layout");
  return { error: null, created: email };
}

export type TempPasswordState = { error: AccountError | null; done: boolean };

/** Owner only: a temporary password for someone who forgot theirs (the database checks it too). */
export async function setTempPassword(
  _prev: TempPasswordState,
  formData: FormData,
): Promise<TempPasswordState> {
  const access = await getAccess();
  const id = String(formData.get("id") ?? "");
  if (access?.role !== "owner" || !UUID.test(id) || id === access.userId)
    return { error: "forbidden", done: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_temp_password", {
    p_profile: id,
    p_password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: accountError(error.message), done: false };
  return { error: null, done: true };
}

/** Owner only: change a person's name, role, active state and (for admins) what they may do. */
export async function saveUser(formData: FormData) {
  const access = await getAccess();
  const id = String(formData.get("id") ?? "");
  const role = ROLES.find((r) => r === formData.get("role"));
  const fullName = String(formData.get("full_name") ?? "")
    .trim()
    .slice(0, 80);
  if (access?.role !== "owner" || !UUID.test(id) || !role || !fullName) return;

  const self = id === access.userId; // an owner can't lock themselves out
  const supabase = await createClient();
  ok(
    await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        role: self ? "owner" : role,
        ...(self ? {} : { is_active: formData.get("active") === "on" }),
      })
      .eq("id", id),
  );

  const want =
    self || role !== "admin"
      ? []
      : PERMISSIONS.filter((p) => formData.getAll("permissions").includes(p));
  const { data: cur } = ok(
    await supabase
      .from("admin_permissions")
      .select("permission")
      .eq("profile_id", id),
  );
  const have = new Set((cur ?? []).map((r) => r.permission));
  const drop = [...have].filter(
    (p) => !want.includes(p as (typeof PERMISSIONS)[number]),
  );
  const add = want.filter((p) => !have.has(p));
  if (drop.length)
    ok(
      await supabase
        .from("admin_permissions")
        .delete()
        .eq("profile_id", id)
        .in("permission", drop),
    );
  if (add.length)
    ok(
      await supabase
        .from("admin_permissions")
        .insert(add.map((permission) => ({ profile_id: id, permission }))),
    );
  await flash("saved");
  revalidatePath("/[locale]", "layout");
}

/**
 * Admins with manage_users: rename someone. Only the name; roles, active state
 * and permissions stay with owners. The database refuses renaming an owner for anyone but owners.
 */
export async function renameUser(formData: FormData) {
  const access = await getAccess();
  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("full_name") ?? "")
    .trim()
    .slice(0, 80);
  if (!can(access, "manage_users") || !UUID.test(id) || !fullName) return;
  ok(
    await (
      await createClient()
    )
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", id),
  );
  await flash("saved");
  revalidatePath("/[locale]", "layout");
}

// ---------- points settings (owners only; RLS enforces the same) ----------

const label = (f: FormData, key: string) =>
  String(f.get(key) ?? "")
    .trim()
    .slice(0, 40);
const number = (f: FormData, key: string) => Number(f.get(key));
const isOwner = async () => (await getAccess())?.role === "owner";
/** After a successful write: the "Saved" / "Deleted" message, then fresh pages. */
const refreshScores = async (kind: FlashKind = "saved") => {
  await flash(kind);
  revalidatePath("/[locale]", "layout");
};

function typeValues(f: FormData) {
  const values = {
    name_ar: label(f, "name_ar"),
    name_en: label(f, "name_en"),
    points: number(f, "points"),
  };
  const valid =
    values.name_ar &&
    values.name_en &&
    values.points > 0 &&
    values.points < 100;
  return valid ? values : null;
}

export async function saveTaskType(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const values = typeValues(formData);
  if (!(await isOwner()) || !UUID.test(id) || !values) return;
  const supabase = await createClient();
  ok(
    await supabase
      .from("task_types")
      .update({ ...values, is_active: formData.get("active") === "on" })
      .eq("id", id),
  );
  await refreshScores();
}

export async function addTaskType(formData: FormData) {
  const values = typeValues(formData);
  if (!(await isOwner()) || !values) return;
  const supabase = await createClient();
  ok(await supabase.from("task_types").insert({ ...values, sort: 99 }));
  await refreshScores();
}

export async function saveRules(formData: FormData) {
  if (!(await isOwner())) return;
  const supabase = await createClient();
  for (const key of SCORE_RULES) {
    const value = number(formData, key);
    if (!Number.isFinite(value) || Math.abs(value) > 99) continue;
    ok(await supabase.from("score_rules").update({ value }).eq("key", key));
  }
  await refreshScores();
}

function rankValues(f: FormData) {
  const values = {
    name_ar: label(f, "name_ar"),
    name_en: label(f, "name_en"),
    min_points: Math.round(number(f, "min_points")),
  };
  const valid =
    values.name_ar &&
    values.name_en &&
    values.min_points >= 0 &&
    values.min_points <= 100000;
  return valid ? values : null;
}

/** Two ranks cannot start at the same number: send the owner back with a message. */
function rankSaved(formData: FormData, error: { code: string } | null) {
  if (error?.code !== "23505") return;
  const l = String(formData.get("locale") ?? "");
  const locale = routing.locales.find((x) => x === l) ?? routing.defaultLocale;
  redirect(`/${locale}/settings?e=rank`);
}

export async function saveRank(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const values = rankValues(formData);
  if (!(await isOwner()) || !UUID.test(id) || !values) return;
  const supabase = await createClient();
  // The starting rank keeps 0 points, so everyone always has a rank.
  const { data: current } = ok(
    await supabase
      .from("rank_levels")
      .select("min_points")
      .eq("id", id)
      .maybeSingle(),
  );
  if (current?.min_points === 0) values.min_points = 0;
  const { error } = await supabase
    .from("rank_levels")
    .update(values)
    .eq("id", id);
  rankSaved(formData, error);
  ok({ error });
  await refreshScores();
}

export async function addRank(formData: FormData) {
  const values = rankValues(formData);
  if (!(await isOwner()) || !values) return;
  const supabase = await createClient();
  const { error } = await supabase.from("rank_levels").insert(values);
  rankSaved(formData, error);
  ok({ error });
  await refreshScores();
}

/** The starting rank (0 points) cannot be deleted, so everyone always has a rank. */
export async function deleteRank(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await isOwner()) || !UUID.test(id)) return;
  const supabase = await createClient();
  ok(
    await supabase
      .from("rank_levels")
      .delete()
      .eq("id", id)
      .gt("min_points", 0),
  );
  await refreshScores("deleted");
}
