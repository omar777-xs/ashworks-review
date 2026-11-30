"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { routing } from "@/i18n/routing";
import { UUID } from "../tasks/constants";

// Teams are managed by owners and admins with manage_users (the database enforces the same rule).

const localeOf = (f: FormData) =>
  routing.locales.find((l) => l === f.get("locale")) ?? routing.defaultLocale;

const teamNameOf = (f: FormData) =>
  String(f.get("name") ?? "")
    .trim()
    .slice(0, 60);

const idOf = (f: FormData, key: string) => {
  const v = String(f.get(key) ?? "");
  return UUID.test(v) ? v : null;
};

/** Reads the form and checks the permission; null when the request is not allowed or not valid. */
async function readForm(formData: FormData) {
  if (!can(await getAccess(), "manage_users")) return null;
  return {
    team: idOf(formData, "team_id"),
    person: idOf(formData, "profile_id"),
    name: teamNameOf(formData),
    supabase: await createClient(),
  };
}

/** Back to the teams page; `failed` shows the error line there. */
function finish(formData: FormData, failed = false): never {
  revalidatePath("/[locale]/teams", "layout");
  redirect(`/${localeOf(formData)}/teams${failed ? "?e=1" : ""}`);
}

/** New team. A duplicate name is an expected failure, shown on the page. */
export async function createTeam(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.name) finish(formData, true);
  const { error } = await f.supabase.from("teams").insert({ name: f.name });
  if (!error) await flash("saved");
  finish(formData, !!error);
}

export async function renameTeam(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.team || !f.name) finish(formData, true);
  const { error } = await f.supabase
    .from("teams")
    .update({ name: f.name })
    .eq("id", f.team);
  if (!error) await flash("saved");
  finish(formData, !!error);
}

/** Deleting a team removes its memberships only; the people stay. */
export async function deleteTeam(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.team) finish(formData, true);
  ok(await f.supabase.from("teams").delete().eq("id", f.team));
  await flash("deleted");
  finish(formData);
}

export async function addMember(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.team || !f.person) finish(formData, true);
  const { error } = await f.supabase
    .from("team_members")
    .insert({ team_id: f.team, profile_id: f.person });
  finish(formData, !!error);
}

export async function removeMember(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.team || !f.person) finish(formData, true);
  ok(
    await f.supabase
      .from("team_members")
      .delete()
      .eq("team_id", f.team)
      .eq("profile_id", f.person),
  );
  await flash("saved");
  finish(formData);
}

/** Make someone the team leader, or stop them being one. */
export async function setLeader(formData: FormData) {
  const f = await readForm(formData);
  if (!f?.team || !f.person) finish(formData, true);
  ok(
    await f.supabase
      .from("team_members")
      .update({ is_leader: formData.get("leader") === "1" })
      .eq("team_id", f.team)
      .eq("profile_id", f.person),
  );
  await flash("saved");
  finish(formData);
}
