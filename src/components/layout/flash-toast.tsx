"use client";

import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";

/**
 * The one-shot "Saved" / "Deleted" message set by a server action (lib/flash.ts). The app layout
 * reads the cookie and passes its value here. The message keeps its own state for 2.5 s: the
 * cookie is cleared at once, so a refresh right after (a live update) passes no value and must not
 * cut the message short.
 */
export function FlashToast({
  value,
  text,
}: {
  value: string | null;
  text: { saved: string; deleted: string };
}) {
  const [seen, setSeen] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  // A new message from the server (adjusting state while rendering, as React recommends for
  // state that follows a prop).
  if (value && value !== seen) {
    setSeen(value);
    setShown(value);
  }

  useEffect(() => {
    if (!shown) return;
    document.cookie = "flash=; path=/; max-age=0; samesite=lax";
    const timer = window.setTimeout(() => setShown(null), 2500);
    return () => window.clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  const deleted = shown.startsWith("deleted");
  const Icon = deleted ? Trash2 : Check;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flash-toast bg-popover text-popover-foreground fixed inset-x-0 bottom-6 z-50 mx-auto flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-lg"
    >
      <Icon aria-hidden className="size-4" />
      {deleted ? text.deleted : text.saved}
    </div>
  );
}
