"use client";

import { useEffect } from "react";

/** Desktop only: one colour blob drifts after the mouse. */
export function WallpaperFollow() {
  useEffect(() => {
    const blob = document.querySelector<HTMLElement>(".wall-fx .b1");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!blob) return;
    function onMove(e: PointerEvent) {
      if (!blob || reduced.matches || e.pointerType !== "mouse") return;
      const w = blob.offsetWidth;
      blob.classList.add("follow");
      blob.style.translate = `${e.clientX - w / 2}px ${e.clientY - w / 2}px`;
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      blob.classList.remove("follow");
      blob.style.translate = "";
    };
  }, []);
  return null;
}
