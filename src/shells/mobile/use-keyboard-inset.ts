"use client";

import { useEffect, type RefObject } from "react";

/** The part of the layout viewport the on-screen keyboard covers, in px (never negative). */
export function keyboardInset(
  layoutHeight: number,
  visual: { height: number; offsetTop: number },
): number {
  return Math.max(
    0,
    Math.round(layoutHeight - visual.height - visual.offsetTop),
  );
}

/**
 * While `active`, writes the height of the on-screen keyboard as `--kb` onto the element,
 * so a panel anchored at the bottom can sit above it (iOS Safari keeps the layout
 * viewport and only shrinks the visual one; no interactive-widget=resizes-content).
 */
export function useKeyboardInset(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!active || !el || !vv) return;
    const viewport = vv;
    let frame = 0;
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el!.style.setProperty(
          "--kb",
          `${keyboardInset(window.innerHeight, viewport)}px`,
        );
      });
    }
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      el.style.removeProperty("--kb");
    };
  }, [ref, active]);
}
