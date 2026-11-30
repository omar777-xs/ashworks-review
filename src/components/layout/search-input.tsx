"use client";

import { usePathname, useSearchParams } from "next/navigation";

const field =
  "placeholder:text-muted-foreground focus-visible:ring-ring/50 h-9 w-56 rounded-xl bg-transparent ps-9 pe-3 text-sm outline-none focus-visible:ring-3";

/**
 * The top bar's search box. On the search page it shows the words searched for;
 * elsewhere it is empty. `key` resets it when the search changes.
 */
export function SearchInput({ label }: { label: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const q = pathname.endsWith("/search") ? (params.get("q") ?? "") : "";
  return (
    <input
      key={q}
      name="q"
      type="search"
      defaultValue={q}
      placeholder={label}
      aria-label={label}
      className={field}
    />
  );
}

/** Shown until the search params are known (the same box, empty). */
export function SearchInputFallback({ label }: { label: string }) {
  return (
    <input
      name="q"
      type="search"
      placeholder={label}
      aria-label={label}
      className={field}
    />
  );
}
