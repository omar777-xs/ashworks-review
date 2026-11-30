"use client";

import { useEffect, useLayoutEffect } from "react";

// The period (day or month) the dashboard last showed in this page session.
let lastPeriod: string | null = null;

/**
 * The dashboard's numbers count up (and the workload bars grow) on the first view after a sign-in
 * or a reload; afterwards `data-intro-done` on <html> keeps them still, so coming back to the
 * dashboard inside the site shows them at once. The sign-in page removes the mark again
 * (login-backdrop.tsx). Switching to another day or month counts the numbers up again: the
 * `.recount` class (globals.css) is set before the new numbers are painted, then removed.
 */
export function IntroDone({ period }: { period: string }) {
  useEffect(() => {
    const id = window.setTimeout(
      () => document.documentElement.setAttribute("data-intro-done", ""),
      2500,
    );
    return () => window.clearTimeout(id);
  }, []);

  useLayoutEffect(() => {
    const changed = lastPeriod !== null && lastPeriod !== period;
    lastPeriod = period;
    if (!changed) return;
    const root = document.querySelector(".intro");
    root?.classList.add("recount");
    const id = window.setTimeout(() => root?.classList.remove("recount"), 1400);
    return () => {
      window.clearTimeout(id);
      root?.classList.remove("recount");
    };
  }, [period]);

  return null;
}
