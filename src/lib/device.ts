// Two devices per account (migration device_limit). Each browser gets a random key in this cookie
// (set by src/proxy.ts); signed-in pages claim it with public.claim_device().
export const DEVICE_COOKIE = "ashworks_device";

/** A new random key: 64 hex characters. */
export const newDeviceKey = () =>
  crypto.randomUUID().replaceAll("-", "") +
  crypto.randomUUID().replaceAll("-", "");

/** A short name for a browser from its user agent, e.g. "Chrome · Android". */
export function deviceLabel(ua: string | null) {
  if (!ua) return "";
  const browser =
    [
      ["Edg/", "Edge"],
      ["OPR/", "Opera"],
      ["SamsungBrowser", "Samsung Internet"],
      ["Firefox/", "Firefox"],
      ["CriOS", "Chrome"],
      ["Chrome/", "Chrome"],
      ["Safari/", "Safari"],
    ].find(([token]) => ua.includes(token))?.[1] ?? "";
  const os =
    [
      ["iPhone", "iPhone"],
      ["iPad", "iPad"],
      ["Android", "Android"],
      ["Windows", "Windows"],
      ["Mac OS X", "Mac"],
      ["Linux", "Linux"],
    ].find(([token]) => ua.includes(token))?.[1] ?? "";
  return [browser, os].filter(Boolean).join(" · ");
}

/** sha256 of a key, as the database stores it (to mark "this device" in a list). */
export async function deviceHash(key: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
