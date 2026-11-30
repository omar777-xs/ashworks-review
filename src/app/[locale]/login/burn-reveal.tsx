"use client";

import { useEffect, useRef } from "react";
import { runBurn, type BurnOptions } from "./burn-core";

/**
 * The sign-in opening: the page-coloured sheet burns away along a noisy edge
 * with a white-hot rim and a little ash smoke, starting the moment the page runs. It draws in a
 * worker on an OffscreenCanvas, so the page's own loading (the chrome, hydration) never stutters
 * it; where that is not possible it draws on the page.
 */
export function BurnReveal({
  lite,
  onStart,
  onDone,
}: {
  lite: boolean;
  /** Called once the burn canvas shows the whole sheet (the CSS sheet may then step aside). */
  onStart: () => void;
  /** Called when the burn is over (true), or at once without WebGL (false). */
  onDone: (burned: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  const started = useRef(onStart);
  useEffect(() => {
    done.current = onDone;
    started.current = onStart;
  });
  // A canvas can be handed to a worker only once: keep the run across React's development
  // re-mount instead of starting a second one.
  const run = useRef<{ stop: () => void; timer?: number } | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (run.current) {
      window.clearTimeout(run.current.timer);
    } else {
      const css = getComputedStyle(document.documentElement);
      const dark = document.documentElement.classList.contains("dark");
      const scale = lite ? 0.35 : 0.6;
      const options: BurnOptions = {
        width: Math.max(1, Math.round(el.clientWidth * scale)),
        height: Math.max(1, Math.round(el.clientHeight * scale)),
        sheet:
          rgb(css.getPropertyValue("--background")) ??
          (dark ? [0.02, 0.02, 0.024] : [0.91, 0.92, 0.93]),
        // A white-hot rim on dark; on the light page a dark grey one, or it would not show.
        hot: dark ? [0.95, 0.95, 0.96] : [0.3, 0.31, 0.33],
        ash: dark ? [0.72, 0.74, 0.77] : [0.25, 0.26, 0.28],
      };
      const finish = (burned: boolean) => done.current(burned);
      const start = () => started.current();
      if ("transferControlToOffscreen" in el && typeof Worker === "function") {
        const worker = new Worker(
          new URL("./burn-worker.ts", import.meta.url),
          { type: "module" },
        );
        const offscreen = el.transferControlToOffscreen();
        worker.onmessage = (
          event: MessageEvent<"start" | "done" | "failed">,
        ) => {
          if (event.data === "start") start();
          else finish(event.data === "done");
        };
        worker.onerror = () => finish(false);
        worker.postMessage({ canvas: offscreen, options }, [offscreen]);
        run.current = { stop: () => worker.terminate() };
      } else {
        run.current = { stop: runBurn(el, options, finish, start) };
      }
    }
    return () => {
      // Stop only if React does not mount it again right away (development double mount).
      const current = run.current;
      if (current) current.timer = window.setTimeout(current.stop, 0);
    };
  }, [lite]);

  return <canvas ref={canvas} aria-hidden className="burn-canvas" />;
}

/** "#rrggbb" or "rgb(r, g, b)" → [r, g, b] in 0..1, or null. */
function rgb(css: string): number[] | null {
  const hex = css.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex)
    return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16) / 255);
  const parts = css.match(/\d+(\.\d+)?/g);
  return parts && parts.length >= 3
    ? parts.slice(0, 3).map((n) => Number(n) / 255)
    : null;
}
