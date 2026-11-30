"use client";

import { useEffect, useRef } from "react";
import type { PaperShaderElement } from "@paper-design/shaders";
import { LiquidMetal } from "@paper-design/shaders-react";

const SPEED = 0.18;
const RAMP_MS = 2500;

/**
 * Slow full-bleed chrome, loaded on demand by LoginBackdrop. It draws few pixels and lets the
 * browser scale them up (the picture is soft anyway, so it looks the same): 640×360 at most, and
 * 384×216 on weak devices (`lite`). The size is fixed from the start, so the picture never
 * changes once shown (smooth on every device, even at a lower scale).
 */
export default function ChromeShader({
  dark,
  lite,
  onShown,
}: {
  dark: boolean;
  lite: boolean;
  /** Called when the fade-in has finished. */
  onShown: () => void;
}) {
  // Starts on its still frame (the same picture as the CSS still under it) and eases up to its
  // speed, so the motion begins softly. The speed goes straight to the shader
  // (`paperShaderMount`), not through React: no re-render on every frame.
  const box = useRef<PaperShaderElement>(null);
  useEffect(() => {
    let raf = 0;
    let start = 0;
    const ramp = (now: number) => {
      const mount = box.current?.paperShaderMount;
      if (mount) {
        start ||= now;
        const t = Math.min(1, (now - start) / RAMP_MS);
        mount.setSpeed(SPEED * t * t * (3 - 2 * t));
        if (t === 1) return;
      }
      raf = requestAnimationFrame(ramp);
    };
    raf = requestAnimationFrame(ramp);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <LiquidMetal
      ref={box}
      onAnimationEnd={onShown}
      className="animate-in fade-in absolute inset-0 duration-500"
      style={{ width: "100%", height: "100%" }}
      colorBack={dark ? "#000000" : "#d9dce0"}
      colorTint={dark ? "#c9ccd1" : "#ffffff"}
      shape="none"
      scale={1}
      repetition={1.6}
      softness={0.45}
      distortion={0.32}
      contour={0.4}
      shiftRed={0}
      shiftBlue={0}
      angle={60}
      speed={0}
      maxPixelCount={lite ? 384 * 216 : 640 * 360}
      minPixelRatio={lite ? 0.5 : 1}
    />
  );
}
