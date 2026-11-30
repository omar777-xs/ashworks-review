"use server";

import { revalidatePath } from "next/cache";
import { can, getAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { flash, type FlashKind } from "@/lib/flash";
import { ok } from "@/lib/db";
import { UUID } from "../tasks/constants";
import {
  STATUSES,
  cairoInstant,
  isDate,
  isTime,
  type AttendanceStatus,
} from "./constants";

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
/** After a successful write: the "Saved" / "Deleted" message, then fresh pages. */
const refresh = async (kind: FlashKind = "saved") => {
  await flash(kind);
  revalidatePath("/[locale]/attendance", "layout");
};

// Check-in and check-out are sent from the browser (office-buttons.tsx), so the database sees
// the office network.

/** Approver: confirm a day, optionally changing its status (late / absent / leave). */
export async function approveDay(formData: FormData) {
  const id = text(formData.get("id"), 36);
  const status = text(formData.get("status"), 10) as AttendanceStatus;
  if (
    !can(await getAccess(), "view_attendance") ||
    !UUID.test(id) ||
    !STATUSES.includes(status)
  )
    return;
  const supabase = await createClient();
  ok(
    await supabase
      .from("attendance")
      .update({
        status,
        excused: status === "absent" && formData.get("excused") === "on",
        approved_at: new Date().toISOString(),
      })
      .eq("id", id),
  );
  await refresh();
}

/** Approver: record a day for someone (for example an absence). It is approved on entry. */
export async function recordDay(formData: FormData) {
  const access = await getAccess();
  const person = text(formData.get("profile_id"), 36);
  const date = text(formData.get("work_date"), 10);
  const status = text(formData.get("status"), 10) as AttendanceStatus;
  if (
    !access ||
    !can(access, "view_attendance") ||
    !UUID.test(person) ||
    !isDate(date) ||
    !STATUSES.includes(status)
  )
    return;
  const supabase = await createClient();
  const res = await supabase.from("attendance").upsert(
    {
      profile_id: person,
      work_date: date,
      status,
      excused: status === "absent" && formData.get("excused") === "on",
      approved_at: new Date().toISOString(),
      approved_by: access.userId,
    },
    { onConflict: "profile_id,work_date" },
  );
  ok(res);
  await refresh();
}

export async function addDeduction(formData: FormData) {
  const person = text(formData.get("profile_id"), 36);
  const date = text(formData.get("work_date"), 10);
  const amount = Number(formData.get("amount"));
  if (
    (await getAccess())?.role !== "owner" ||
    !UUID.test(person) ||
    !isDate(date) ||
    !(amount > 0) ||
    amount > 1_000_000
  )
    return;
  const supabase = await createClient();
  ok(
    await supabase.from("deductions").insert({
      profile_id: person,
      work_date: date,
      amount,
      reason: text(formData.get("reason"), 200) || null,
    }),
  );
  await refresh();
}

export async function deleteDeduction(formData: FormData) {
  const id = text(formData.get("id"), 36);
  if ((await getAccess())?.role !== "owner" || !UUID.test(id)) return;
  ok(await (await createClient()).from("deductions").delete().eq("id", id));
  await refresh("deleted");
}

/** Approver: set the check-out time for someone who forgot to check out. */
export async function setCheckOut(formData: FormData) {
  const id = text(formData.get("id"), 36),
    date = text(formData.get("work_date"), 10),
    at = text(formData.get("time"), 5);
  if (
    !can(await getAccess(), "view_attendance") ||
    !UUID.test(id) ||
    !isDate(date) ||
    !isTime(at)
  )
    return;
  ok(
    await (
      await createClient()
    )
      .from("attendance")
      .update({ check_out: cairoInstant(date, at) })
      .eq("id", id),
  );
  await refresh();
}
