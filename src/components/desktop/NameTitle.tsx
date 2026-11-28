"use client";

import { useEffect, useRef } from "react";

/**
 * The name as variable type: letters near the cursor get narrower and bolder.
 * Server-rendered letter by letter, so nothing shifts on hydration.
 */
export function NameTitle({ name, id }: { name: string; id: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const vis = ref.current;
    const win = vis?.closest<HTMLElement>(".win") ?? null;
    if (!vis || !win) return;
    const chars = Array.from(vis.querySelectorAll<HTMLElement>(".ch"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function onMove(e: PointerEvent) {
      if (reduced.matches || e.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const s of chars) {
          const r = s.getBoundingClientRect();
          const d = Math.hypot(
            e.clientX - (r.left + r.width / 2),
            e.clientY - (r.top + r.height / 2),
          );
          const k = Math.max(0, 1 - d / 220);
          s.style.setProperty("--wd", (90 - 15 * k).toFixed(1));
          s.style.setProperty("--wg", String(Math.round(700 + 100 * k)));
        }
      });
    }
    function onLeave() {
      cancelAnimationFrame(frame);
      for (const s of chars) {
        s.style.removeProperty("--wd");
        s.style.removeProperty("--wg");
      }
    }
    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const words = name.split(" ");
  return (
    <h1 className="name" id={id}>
      <span className="sr-only">{name}</span>
      <span className="name-vis" aria-hidden="true" ref={ref}>
        {words.map((word, wi) => (
          <span key={wi}>
            <span className="w">
              {Array.from(word).map((ch, ci) => (
                <span className="ch" key={ci}>
                  {ch}
                </span>
              ))}
            </span>
            {wi < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </h1>
  );
}
