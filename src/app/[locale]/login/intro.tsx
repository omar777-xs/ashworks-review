"use client";

import { useState, useSyncExternalStore } from "react";
import { useRichGlass } from "@/components/glass";
import { BurnReveal } from "./burn-reveal";

const noop = () => () => {};

/**
 * The sign-in opening, every time the page opens. The first paint is a sheet in
 * the page colour over the whole page (CSS, `.burn-sheet`); as soon as the page runs, it burns away
 * (burn-reveal.tsx, drawn in a worker) and shows the chrome, the text and the card at once. The
 * chrome starts as its still frame and eases into motion while the sheet burns (login-backdrop.tsx).
 * Without WebGL the sheet fades. Phones and tablets (touch as the main pointer) and
 * reduced motion: no sheet at all, the page shows at once.
 */
export function LoginIntro({ children }: { children: React.ReactNode }) {
  const lite = !useRichGlass();
  const still = useSyncExternalStore(
    noop,
    () =>
      matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches,
    () => false,
  );
  // "covered" until the burn canvas shows the whole sheet, then the CSS sheet steps aside.
  const [phase, setPhase] = useState<"covered" | "burning" | "fading" | "open">(
    "covered",
  );

  return (
    <>
      {children}
      {phase !== "open" && !still && (
        <div
          aria-hidden
          className={
            phase === "fading" ? "burn-sheet burn-sheet-out" : "burn-sheet"
          }
          data-burning={phase === "burning" || undefined}
          onAnimationEnd={(e) => {
            if (e.animationName === "burn-sheet-out") setPhase("open");
          }}
        >
          {phase !== "fading" && (
            <BurnReveal
              lite={lite}
              onStart={() => setPhase("burning")}
              onDone={(burned) => setPhase(burned ? "open" : "fading")}
            />
          )}
        </div>
      )}
    </>
  );
}
