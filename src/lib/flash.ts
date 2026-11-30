import { cookies } from "next/headers";

export type FlashKind = "saved" | "deleted";
/** Read and cleared by components/layout/flash-toast.tsx (same name there). */
export const FLASH_COOKIE = "flash";

/**
 * Call from a server action after a successful write: the next render of the app shell shows a
 * short "Saved" / "Deleted" message (components/layout/flash-toast.tsx), which then clears the
 * cookie. The timestamp makes every save a new message. Not httpOnly: the browser deletes it.
 */
export async function flash(kind: FlashKind) {
  (await cookies()).set(FLASH_COOKIE, `${kind}.${Date.now()}`, {
    path: "/",
    maxAge: 15,
    sameSite: "lax",
  });
}
