"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// The shader (WebGL, ~11 KB) stays out of the page bundle: it loads right after the page runs.
const ChromeShader = dynamic(() => import("./liquid-metal"), { ssr: false });

type Mode = "full" | "lite" | "off";
const noop = () => () => {};

// The shader needs WebGL2. Asked once: browsers without it keep the still frame, instead of the
// shader failing (and reporting an error to Sentry) on every visit.
let webgl2: boolean | undefined;
function hasWebgl2() {
  if (webgl2 === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl2 = !!gl;
    // Give the test context back at once: browsers allow only a few at a time.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl2;
}

/**
 * The chrome always moves, on every device that can draw it: "lite" (low
 * resolution) on weak devices, with reduced motion or data saver (all of them carry `data-lite`,
 * set before first paint in the root layout); "full" everywhere else. "off" before the page is in
 * a browser, and in browsers without WebGL2 (the still frame stays).
 */
function shaderMode(): Mode {
  if (!hasWebgl2()) return "off";
  return document.documentElement.hasAttribute("data-lite") ? "lite" : "full";
}

/**
 * Sign-in backdrop: a real still frame of the chrome (CSS, `.chrome-scene`) that the opening burn
 * reveals at once; the live shader starts on that same frame, fades in over it and eases into
 * motion while the sheet is still burning. Once it is fully shown the still frame leaves.
 */
export function LoginBackdrop() {
  // After a sign-in the dashboard plays its entrance again (see dashboard/intro.tsx).
  useEffect(
    () => document.documentElement.removeAttribute("data-intro-done"),
    [],
  );
  const mode = useSyncExternalStore<Mode>(noop, shaderMode, () => "off");
  // The shader is a little see-through: once it is fully shown the still frame leaves, or it would
  // show through as a second, unmoving pattern.
  const [live, setLive] = useState(false);
  return (
    <div
      aria-hidden
      className={cn(
        "chrome-scene absolute inset-0 -z-10",
        live && "chrome-live",
      )}
    >
      {mode !== "off" && (
        <ChromeShader
          dark={document.documentElement.classList.contains("dark")}
          lite={mode === "lite"}
          onShown={() => setLive(true)}
        />
      )}
      <div className="from-background/85 via-background/35 absolute inset-0 bg-gradient-to-r to-transparent rtl:bg-gradient-to-l" />
    </div>
  );
}
