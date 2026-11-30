import { cache } from "react";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type BoardRow =
  Database["public"]["Functions"]["score_board"]["Returns"][number];

/** Everyone's total and rank, highest total first (public to every active person). Cached per request. */
export const getScoreBoard = cache(async (): Promise<BoardRow[]> => {
  const supabase = await createClient();
  return ok(await supabase.rpc("score_board")).data ?? [];
});

export const rankName = (row: BoardRow | undefined, locale: string) =>
  (locale === "ar" ? row?.rank_ar : row?.rank_en) ?? "—";

export const nextRankName = (row: BoardRow, locale: string) =>
  (locale === "ar" ? row.next_ar : row.next_en) ?? null;

/** Points with at most two decimals, in the page's language. */
export const points = (n: number | null | undefined, locale: string) =>
  Number(n ?? 0).toLocaleString(locale, { maximumFractionDigits: 2 });

/** How far the person is between their rank and the next one, 0–100. */
export function progressToNext(row: BoardRow) {
  if (row.next_min === null || row.rank_min === null) return 100;
  const span = row.next_min - row.rank_min;
  const done = ((row.total - row.rank_min) / span) * 100;
  return Math.min(100, Math.max(0, done));
}
