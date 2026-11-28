"use client";

import { useEffect, type RefObject } from "react";

import { applyWave, clearWave, TOUCH_WAVE } from "@/lib/os/name-wave";

/**
 * The name follows the finger on the phone (docs/MOBIL-FEINPLANUNG.md, task 15; no tilt).
 * Touch events instead of pointer events: they keep coming while the page scrolls, where
 * a touch pointer is cancelled. Listeners are passive, so scrolling and zoom stay native.
 * Renders nothing; the per-frame values only reach CSS variables.
 */
export function NameTouch({
  letters,
}: {
  /** The `.name-vis` element holding one `.ch` per letter. */
  letters: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    const vis = letters.current;
    const area = vis?.closest<HTMLElement>(".win") ?? null;
    if (!vis || !area) return;
    const chars = Array.from(vis.querySelectorAll<HTMLElement>(".ch"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function onTouch(e: TouchEvent) {
      const t = e.touches[0];
      if (!t || reduced.matches) return;
      const p = { x: t.clientX, y: t.clientY };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => applyWave(chars, p, TOUCH_WAVE));
    }
    function onRelease(e: TouchEvent) {
      if (e.touches.length > 0) return;
      cancelAnimationFrame(frame);
      clearWave(chars);
    }

    const opts = { passive: true } as const;
    area.addEventListener("touchstart", onTouch, opts);
    area.addEventListener("touchmove", onTouch, opts);
    area.addEventListener("touchend", onRelease, opts);
    area.addEventListener("touchcancel", onRelease, opts);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("touchstart", onTouch);
      area.removeEventListener("touchmove", onTouch);
      area.removeEventListener("touchend", onRelease);
      area.removeEventListener("touchcancel", onRelease);
      clearWave(chars);
    };
  }, [letters]);

  return null;
}
