import { cache } from "react";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ok } from "./db";
import { avatarUrl } from "./avatar";
import { DEVICE_COOKIE, deviceLabel } from "./device";
import type { AppRole } from "@/lib/supabase/database.types";

export type Permission =
  | "manage_users"
  | "manage_clients"
  | "manage_projects"
  | "manage_tasks"
  | "approve_tasks"
  | "view_attendance"
  | "manage_requests";

export type Access = {
  userId: string;
  role: AppRole;
  name: string;
  /** Public address of the person's photo, or null. */
  avatar: string | null;
  /** New account or temporary password: must choose a password before using the site. */
  mustChangePassword: boolean;
  permissions: ReadonlySet<string>;
};

/**
 * The signed-in person and whether this browser may be used (two devices per account, migration
 * device_limit). The device is claimed alongside the profile query, so pages are not slower.
 */
const load = cache(
  async (): Promise<{ access: Access | null; deviceBlocked: boolean }> => {
    const none = { access: null, deviceBlocked: false };
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return none;

    const [jar, head] = await Promise.all([cookies(), headers()]);
    const key = jar.get(DEVICE_COOKIE)?.value;
    const [{ data: profile }, claim] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "role, is_active, full_name, email, avatar_url, must_change_password",
        )
        .eq("id", userId)
        .maybeSingle()
        .then(ok),
      key
        ? supabase
            .rpc("claim_device", {
              p_key: key,
              p_label: deviceLabel(head.get("user-agent")),
            })
            .then(ok)
        : null,
    ]);
    if (!profile?.is_active) return none;
    // No key (a client that keeps no cookies) or a third device: not let in.
    if (!claim?.data) return { access: null, deviceBlocked: true };

    let permissions: string[] = [];
    if (profile.role === "admin") {
      const { data: rows } = ok(
        await supabase
          .from("admin_permissions")
          .select("permission")
          .eq("profile_id", userId),
      );
      permissions = (rows ?? []).map((r) => r.permission);
    }
    return {
      deviceBlocked: false,
      access: {
        userId,
        role: profile.role,
        name: profile.full_name || profile.email || "",
        avatar: avatarUrl(profile.avatar_url),
        mustChangePassword: profile.must_change_password,
        permissions: new Set(permissions),
      },
    };
  },
);

/** Current user's role and admin permissions. Cached per request. */
export const getAccess = async () => (await load()).access;

/** True when this browser was refused: the account already uses its two devices. */
export const isDeviceBlocked = async () => (await load()).deviceBlocked;

/** Owners can do everything; admins only what they were granted. */
export const can = (access: Access | null, permission: Permission) =>
  !!access &&
  (access.role === "owner" ||
    (access.role === "admin" && access.permissions.has(permission)));
