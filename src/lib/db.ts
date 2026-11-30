/** Throws when a Supabase call failed, so the error page shows instead of a silent no-op. */
export function ok<T extends { error: unknown }>(result: T): T {
  if (result.error) throw new Error("Database request failed");
  return result;
}
