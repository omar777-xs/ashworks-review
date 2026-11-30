"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * A write sent straight from the browser to the database, not through a server action. Used where
 * the database must see the person's own internet address (migration office_network: check-in and
 * the office network button); a server action would show it the server's address instead.
 * `write` returns an error text to show, or null on success.
 */
export function useBrowserWrite() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (write: () => Promise<string | null>) =>
    start(async () => {
      setError(null);
      const problem = await write();
      if (problem) {
        setError(problem);
        return;
      }
      // The same "Saved" message a server action gives (lib/flash.ts).
      document.cookie = `flash=saved.${Date.now()}; path=/; max-age=15; samesite=lax`;
      router.refresh();
    });
  return { error, pending, run };
}

/** The Supabase browser client, loaded on demand to keep it out of the first load. */
export async function browserClient() {
  const { createClient } = await import("@/lib/supabase/client");
  return createClient();
}
