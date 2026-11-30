"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin bar at the top of the screen from the moment a link inside the site is clicked until
 * the new page is shown, so a tap always gets an answer. CSS only (`.nav-progress` in globals.css).
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = `${pathname}?${search}`;
  // The page a link was clicked on; the bar runs while we are still on it.
  const [from, setFrom] = useState<string | null>(null);
  const [shown, setShown] = useState(current);
  if (shown !== current) {
    // A new page (or new filters) is on screen: stop the bar (React's "adjust state on change").
    setShown(current);
    setFrom(null);
  }

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab or window
      const link = (e.target as Element | null)?.closest("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download"))
        return;
      const url = new URL(link.href, location.href);
      const samePage =
        url.pathname === location.pathname && url.search === location.search;
      if (url.origin === location.origin && !samePage) setFrom(current);
    };
    // Capture phase: Next.js links cancel the default click to navigate themselves, so the
    // bubbling event would always look cancelled.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [current]);

  return (
    <div
      aria-hidden
      className="nav-progress"
      data-active={from === current || undefined}
    />
  );
}
