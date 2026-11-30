// Codes raised by the account functions in the database (migration staff_accounts).
const CODES = [
  "forbidden",
  "invalid_email",
  "weak_password",
  "invalid_name",
  "invalid_photo",
  "email_taken",
  "too_soon",
  "wrong_password",
  "same_password",
] as const;

/** "mismatch" is checked in the app (the two passwords differ); "failed" is anything unexpected. */
export type AccountError = (typeof CODES)[number] | "mismatch" | "failed";

export const accountError = (message: string): AccountError =>
  CODES.find((code) => message.includes(code)) ?? "failed";
