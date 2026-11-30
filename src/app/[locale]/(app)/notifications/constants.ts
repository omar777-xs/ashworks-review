/** Notification types that have a label in messages (Notifications.types); others show their raw type. */
export const KNOWN_TYPES = [
  "task_assigned",
  "task_review",
  "task_approved",
  "task_changes",
  "task_comment",
  "task_overdue",
  "staff_request",
  "request_update",
  "announcement",
  "deduction",
  "absence",
  "device_blocked",
  "checkout_reminder",
];

/**
 * Colour of a notification: red for a warning about the person's own account, yellow for a
 * reminder to do something now, the usual colour otherwise.
 */
export type Tone = "alert" | "warn" | null;
export const toneOf = (type: string): Tone =>
  type === "device_blocked"
    ? "alert"
    : type === "checkout_reminder"
      ? "warn"
      : null;
export const TONE_DOT = { alert: "bg-destructive", warn: "bg-amber-500" };
export const TONE_TEXT = {
  alert: "text-destructive",
  warn: "text-amber-600 dark:text-amber-400",
};
