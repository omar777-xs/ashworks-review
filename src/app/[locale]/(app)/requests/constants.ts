export const KINDS = ["request", "issue"] as const;
export const STATUSES = [
  "open",
  "in_progress",
  "resolved",
  "rejected",
] as const;
export type RequestKind = (typeof KINDS)[number];
export type RequestStatus = (typeof STATUSES)[number];

/** Requests an employee files about their own work life. A complaint is filed without a name. */
export const STAFF_KINDS = ["leave", "raise", "tools", "complaint"] as const;
export type StaffKind = (typeof STAFF_KINDS)[number];
export const isStaffKind = (k: string): k is StaffKind =>
  (STAFF_KINDS as readonly string[]).includes(k);
