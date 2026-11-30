"use client";

import { useId, useRef } from "react";
import { Bell } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  TONE_DOT,
  TONE_TEXT,
  type Tone,
} from "@/app/[locale]/(app)/notifications/constants";
import { UnreadBubble } from "./live-unread";

export type BellItem = {
  id: string;
  label: string;
  body: string | null;
  href: string;
  unread: boolean;
  /** Red for a warning about the person's own account, yellow for a reminder. */
  tone: Tone;
  when: string;
};

/**
 * The bell opens the latest three notifications in a native popover: it closes
 * on an outside click or Escape without any script of ours; a link closes it before navigating.
 */
export function NotificationsBell({
  unread,
  items,
  text,
}: {
  unread: number;
  items: BellItem[];
  text: { title: string; empty: string; all: string };
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = () => panel.current?.hidePopover();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={unread > 0 ? `${text.title} (${unread})` : text.title}
        className="hover:bg-accent relative grid size-11 place-items-center rounded-xl"
      >
        <Bell className="size-5" />
        <UnreadBubble
          initial={unread}
          className="bg-destructive absolute end-2 top-2 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-semibold text-white"
        />
      </button>
      <div
        id={id}
        ref={panel}
        popover="auto"
        className="bell-popover bg-popover text-popover-foreground rounded-2xl border p-2 shadow-xl"
      >
        <p className="px-2 pt-1 pb-2 text-sm font-semibold">{text.title}</p>
        {items.length === 0 ? (
          <p className="text-muted-foreground px-2 pb-3 text-sm">
            {text.empty}
          </p>
        ) : (
          <ul className="flex flex-col">
            {items.map((n) => (
              <li key={n.id}>
                {/* A plain link (no prefetch): opening it marks the notification read. */}
                <a
                  href={n.href}
                  onClick={close}
                  className="hover:bg-muted flex items-start gap-2.5 rounded-xl px-2 py-2.5 text-sm"
                >
                  <i
                    aria-hidden
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      !n.unread
                        ? "bg-transparent"
                        : n.tone
                          ? TONE_DOT[n.tone]
                          : "bg-primary",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        n.unread ? "font-semibold" : "font-medium",
                        n.tone && TONE_TEXT[n.tone],
                      )}
                    >
                      {n.label}
                    </span>
                    {n.body && (
                      <span className="text-muted-foreground line-clamp-2 block text-xs">
                        <bdi>{n.body}</bdi>
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[11px]">
                    {n.when}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/notifications"
          onClick={close}
          className="hover:bg-muted mt-1 block rounded-xl px-2 py-2 text-center text-xs font-medium"
        >
          {text.all}
        </Link>
      </div>
    </>
  );
}
