"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const noop = () => () => {};
/** True on devices that can afford the real lens and shaders (see the data-lite script in the root layout). */
export const useRichGlass = () =>
  useSyncExternalStore(
    noop,
    () => !document.documentElement.hasAttribute("data-lite"),
    () => false,
  );

/**
 * Glass surface in plain CSS (`.glass`): cheap enough to stay on screen while the page scrolls.
 * The live lens is only on the sign-in card (`login/lens-card.tsx`).
 * `className` sizes the panel; `inner` lays out its content.
 */
export function GlassPanel({
  radius = 24,
  className,
  inner,
  children,
}: {
  radius?: number;
  className?: string;
  inner?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("glass", className)} style={{ borderRadius: radius }}>
      <div className={cn("size-full", inner)}>{children}</div>
    </div>
  );
}
