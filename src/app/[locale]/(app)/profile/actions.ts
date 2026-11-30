"use server";

import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/access";
import { accountError, type AccountError } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import { ok } from "@/lib/db";
import { flash } from "@/lib/flash";
import { UUID } from "../tasks/constants";

export type AccountState = { error: AccountError | null; done: boolean };

const field = (f: FormData, key: string) => String(f.get(key) ?? "");

/** Change your own name, any time. The database trims it and checks 1–80 characters. */
export async function changeName(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const access = await getAccess();
  if (!access) return { error: "forbidden", done: false };
  const name = field(formData, "full_name").trim();
  if (!name || name.length > 80) return { error: "invalid_name", done: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: name })
    .eq("id", access.userId);
  if (error) return { error: accountError(error.message), done: false };
  revalidatePath("/[locale]", "layout");
  return { error: null, done: true };
}

/**
 * Set or remove your own photo. The browser already uploaded the file to "<your id>/<random>.webp"
 * (or .jpg) in the avatars bucket; the database checks the path again. The old file is removed.
 */
export async function setAvatar(
  path: string | null,
): Promise<{ error: AccountError | null }> {
  const access = await getAccess();
  if (!access) return { error: "forbidden" };
  const valid = new RegExp(
    `^${access.userId}/[A-Za-z0-9-]{8,64}\\.(webp|jpg)$`,
  );
  if (path !== null && !valid.test(path)) return { error: "invalid_photo" };

  const supabase = await createClient();
  const { data: me } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", access.userId)
    .maybeSingle();
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: path })
    .eq("id", access.userId);
  if (error) return { error: accountError(error.message) };

  const old = me?.avatar_url;
  if (old && old !== path) {
    // A leftover file is harmless (its address is random), so a failed removal does not undo the change.
    const { error: removeError } = await supabase.storage
      .from("avatars")
      .remove([old]);
    if (removeError) console.error("avatar remove failed", removeError.message);
  }
  revalidatePath("/[locale]", "layout");
  return { error: null };
}

/** Change your own sign-in email. The database allows it once every 14 days. */
export async function changeEmail(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  if (!(await getAccess())) return { error: "forbidden", done: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("change_my_email", {
    p_email: field(formData, "email").trim(),
  });
  if (error) return { error: accountError(error.message), done: false };
  revalidatePath("/[locale]", "layout");
  return { error: null, done: true };
}

/** Change your own password: needs the current one; the database allows it once every 7 days. */
export async function changePassword(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  if (!(await getAccess())) return { error: "forbidden", done: false };
  const password = field(formData, "password");
  if (password !== field(formData, "confirm"))
    return { error: "mismatch", done: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("change_my_password", {
    p_old: field(formData, "current"),
    p_new: password,
  });
  if (error) return { error: accountError(error.message), done: false };
  // The whole app: on a first sign-in the layout shows the site once the password is chosen.
  revalidatePath("/[locale]", "layout");
  return { error: null, done: true };
}

/**
 * Remove one of the browsers an account uses (migration device_limit), freeing its place:
 * your own from My profile, anyone's for an owner (Settings). The database checks the same.
 */
export async function removeDevice(formData: FormData) {
  const access = await getAccess();
  const id = String(formData.get("id") ?? "");
  if (!access || !UUID.test(id)) return;
  const supabase = await createClient();
  let query = supabase.from("user_devices").delete().eq("id", id);
  if (access.role !== "owner") query = query.eq("profile_id", access.userId);
  ok(await query);
  await flash("deleted");
  revalidatePath("/[locale]", "layout");
}
