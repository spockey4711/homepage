"use client";

import { useEffect, useRef } from "react";

import { applyWave, clearWave, MOUSE_WAVE } from "@/lib/os/name-wave";
import { WhenShell } from "@/shells/active-shell";
import { NameTouch } from "@/shells/mobile/NameTouch";

/**
 * The name as variable type: letters near the cursor get narrower and bolder; on the
 * phone, near the finger (NameTouch). Server-rendered letter by letter, so nothing
 * shifts on hydration.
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
      const p = { x: e.clientX, y: e.clientY };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => applyWave(chars, p, MOUSE_WAVE));
    }
    function onLeave() {
      cancelAnimationFrame(frame);
      clearWave(chars);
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
      <WhenShell id="mobile">
        <NameTouch letters={ref} />
      </WhenShell>
    </h1>
  );
}
