"use server";

import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { flash, type FlashKind } from "@/lib/flash";
import { ok } from "@/lib/db";
import { UUID } from "../../tasks/constants";
import { isDate } from "../../attendance/constants";
import { ASSET_KINDS, DELIVERABLE_STATUSES } from "./constants";

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
/** After a successful write: the "Saved" / "Deleted" message, then fresh pages. */
const refresh = async (kind: FlashKind = "saved") => {
  await flash(kind);
  revalidatePath("/[locale]/clients", "layout");
};
const web = (u: string) => {
  try {
    return ["http:", "https:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
};

export async function addAsset(formData: FormData) {
  const client = text(formData.get("client_id"), 36),
    title = text(formData.get("title"), 120),
    url = text(formData.get("url"), 500);
  const kind = ASSET_KINDS.find((k) => k === formData.get("kind"));
  if (
    !can(await getAccess(), "manage_clients") ||
    !UUID.test(client) ||
    !kind ||
    !title ||
    !web(url)
  )
    return;
  ok(
    await (
      await createClient()
    )
      .from("client_assets")
      .insert({ client_id: client, kind, title, url }),
  );
  await refresh();
}

export async function deleteAsset(formData: FormData) {
  const id = text(formData.get("id"), 36);
  if (!can(await getAccess(), "manage_clients") || !UUID.test(id)) return;
  ok(await (await createClient()).from("client_assets").delete().eq("id", id));
  await refresh("deleted");
}

export async function addDeliverable(formData: FormData) {
  const project = text(formData.get("project_id"), 36),
    title = text(formData.get("title"), 160),
    due = text(formData.get("due_date"), 10);
  if (
    !can(await getAccess(), "manage_projects") ||
    !UUID.test(project) ||
    !title ||
    (due && !isDate(due))
  )
    return;
  ok(
    await (
      await createClient()
    )
      .from("deliverables")
      .insert({ project_id: project, title, due_date: due || null }),
  );
  await refresh();
}

export async function setDeliverableStatus(formData: FormData) {
  const id = text(formData.get("id"), 36);
  const status = DELIVERABLE_STATUSES.find((s) => s === formData.get("status"));
  if (!can(await getAccess(), "manage_projects") || !UUID.test(id) || !status)
    return;
  ok(
    await (
      await createClient()
    )
      .from("deliverables")
      .update({ status })
      .eq("id", id),
  );
  await refresh();
}

export async function deleteDeliverable(formData: FormData) {
  const id = text(formData.get("id"), 36);
  if (!can(await getAccess(), "manage_projects") || !UUID.test(id)) return;
  ok(await (await createClient()).from("deliverables").delete().eq("id", id));
  await refresh("deleted");
}
