import type { AbstractIntlMessages } from "next-intl";

/**
 * The message namespaces that "use client" components read with useTranslations. Only these go
 * to the browser (inside every page's HTML); server components read all messages on the server.
 * A new namespace in a client component must be added here: `npm run check:messages` (CI) fails
 * otherwise.
 */
export const CLIENT_NAMESPACES = [
  "AccountErrors",
  "Clients",
  "Common",
  "Login",
  "Profile",
  "Projects",
  "Requests",
  "Roles",
  "Settings.add",
  "Settings.temp",
  "Tasks",
] as const;

export function clientMessages(all: AbstractIntlMessages) {
  const picked: AbstractIntlMessages = {};
  for (const name of CLIENT_NAMESPACES) {
    const [top, sub] = name.split(".");
    const value = all[top];
    if (!sub) {
      picked[top] = value;
    } else if (value && typeof value === "object") {
      const group = (picked[top] ?? {}) as AbstractIntlMessages;
      group[sub] = value[sub];
      picked[top] = group;
    }
  }
  return picked;
}
