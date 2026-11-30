"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

// The unread-notifications number, shared by every badge on the page (sidebar, phone bar, top bar).
// The server sends the starting number; <LiveSync> keeps it current while the page is open.
let count: number | null = null;
const listeners = new Set<() => void>();

function setCount(n: number) {
  count = n;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tables whose changes refresh the open page (published in migration realtime_tables). */
const LIVE_TABLES = [
  "tasks",
  "task_assignees",
  "task_comments",
  "task_reviews",
  "task_links",
  "projects",
  "project_members",
  "deliverables",
  "clients",
  "client_assets",
  "requests",
  "attendance",
  "deductions",
  "announcements",
  "teams",
  "team_members",
  "profiles",
  "score_events",
];
/** A burst of changes (one save writes several rows) becomes one refresh. */
const SETTLE_MS = 600;

/**
 * Mounted once in the app layout. On the first touch, scroll or key press (or after 15 s) it loads
 * the Supabase browser client (kept out of the first load) and listens over Realtime:
 * - the person's notifications: recount the unread number and refresh (the bell list);
 * - every table in LIVE_TABLES: refresh the page being shown (any change shows
 *   at once). A refresh re-renders the server parts only; what someone is typing is kept.
 * RLS limits the events to rows the person may read. In a background tab the refresh waits
 * until the tab is shown again.
 */
export function LiveSync({
  userId,
  initial,
}: {
  userId: string;
  initial: number;
}) {
  const router = useRouter();

  // A server render (navigation, marking as read) always brings the true number.
  useEffect(() => setCount(initial), [initial]);

  useEffect(() => {
    let stopped = false;
    let stop: (() => void) | undefined;
    let timer: number | undefined;
    let pending = false;

    const refreshSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.hidden) pending = true;
        else router.refresh();
      }, SETTLE_MS);
    };
    const onVisible = () => {
      if (!document.hidden && pending) {
        pending = false;
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    const start = async () => {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (stopped || !token) return;
      supabase.realtime.setAuth(token);

      const recount = async () => {
        const { count: n, error } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null);
        if (!error && n !== null) setCount(n);
      };
      let channel = supabase.channel(`live:${userId}`).on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `profile_id=eq.${userId}`,
        },
        () => {
          void recount();
          refreshSoon();
        },
      );
      for (const table of LIVE_TABLES)
        channel = channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          refreshSoon,
        );
      channel.subscribe();
      stop = () => void supabase.removeChannel(channel);
      if (stopped) stop();
    };

    // The Realtime client (~75 KB) stays out of the first load: it starts on the person's first
    // touch, scroll or key press, or after 15 s for someone only watching the page. Every device
    // gets it, weak phones included, without slowing the page they open.
    const WAKE = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    let started = false;
    const wake = () => {
      if (started) return;
      started = true;
      WAKE.forEach((e) => window.removeEventListener(e, wake));
      window.clearTimeout(fallback);
      void start();
    };
    WAKE.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    const fallback = window.setTimeout(wake, 15000);
    return () => {
      stopped = true;
      WAKE.forEach((e) => window.removeEventListener(e, wake));
      window.clearTimeout(fallback);
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      stop?.();
    };
  }, [userId, router]);

  return null;
}

/** The red/primary bubble with the live number; nothing when there is nothing unread. */
export function UnreadBubble({
  initial,
  className,
}: {
  initial: number;
  className: string;
}) {
  const n = useSyncExternalStore(
    subscribe,
    () => count ?? initial,
    () => initial,
  );
  if (n <= 0) return null;
  return <span className={className}>{n > 99 ? "99+" : n}</span>;
}
