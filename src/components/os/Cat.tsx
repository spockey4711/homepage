"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { useShellCapabilities } from "@/shells/active-shell";

import { useOsTime, useShell } from "./os-context";

const JUMP_DELAY_MS = 450;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The cat sits on a window's title bar. A click makes it say "miau" and jump onto
 * another visible window. At night it sleeps and only stirs.
 */
export function Cat() {
  const ref = useRef<HTMLButtonElement>(null);
  const { catOn, moveCat, catFromRef } = useShell();
  const { phase } = useOsTime();
  const { catPerchMinWidth } = useShellCapabilities();
  const asleep = phase === "night";
  const [mood, setMood] = useState<"idle" | "talking" | "stirring">("idle");

  // Landed on a new window: fly in from where it jumped off, then take focus.
  useLayoutEffect(() => {
    const el = ref.current;
    const from = catFromRef.current;
    if (!el || !from) return;
    catFromRef.current = null;
    el.focus({ preventScroll: true });
    // Keeps saying "miau" after landing, like the same cat would.

    setMood("talking");
    if (reducedMotion() || typeof el.animate !== "function") return;
    const to = el.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        {
          transform: `translate(${dx / 2}px, ${Math.min(dy, 0) / 2 - 90}px) rotate(-8deg)`,
          offset: 0.5,
        },
        { transform: "translate(0, 0) scale(1.08, 0.9)", offset: 0.88 },
        { transform: "none" },
      ],
      { duration: 640, easing: "cubic-bezier(.3,.6,.3,1)" },
    );
  }, [catFromRef]);

  function restart(next: "talking" | "stirring") {
    setMood("idle");
    requestAnimationFrame(() => setMood(next));
  }

  function onClick() {
    const el = ref.current;
    if (!el) return;
    if (asleep) {
      restart("stirring");
      return;
    }
    restart("talking");
    const bars = Array.from(
      document.querySelectorAll<HTMLElement>("[data-win] > .win-bar"),
    ).filter((bar) => {
      const win = bar.parentElement;
      if (!win || win.dataset.win === catOn || bar.contains(el)) return false;
      const r = bar.getBoundingClientRect();
      return (
        r.top > 70 &&
        r.bottom < window.innerHeight - 90 &&
        r.width > catPerchMinWidth
      );
    });
    if (bars.length === 0) return;
    const target =
      bars[Math.floor(Math.random() * bars.length)]!.parentElement!.dataset
        .win!;
    const from = el.getBoundingClientRect();
    window.setTimeout(
      () => moveCat(target, from),
      reducedMotion() ? 0 : JUMP_DELAY_MS,
    );
  }

  return (
    <button
      ref={ref}
      type="button"
      className={[
        "cat",
        mood === "talking" && "is-talking",
        mood === "stirring" && "is-stirring",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={
        asleep
          ? "Katze. Schläft gerade."
          : "Katze. Springt auf ein anderes Fenster."
      }
      onClick={onClick}
      onAnimationEnd={() => setMood("idle")}
      data-testid="cat"
    >
      <svg viewBox="0 0 64 44" aria-hidden="true">
        <path className="cat-tail" d="M50 38c8 0 11-6 9-12" />
        <path
          className="cat-body"
          d="M10 44c0-12 6-20 16-20h8c10 0 16 8 16 20z"
        />
        <path
          className="cat-head"
          d="M12 24c-3 0-6-3-6-8V2l7 7h10l7-7v14c0 5-3 8-6 8z"
        />
        <path className="cat-eye open" d="M13.5 15.5h.01M22.5 15.5h.01" />
        <path className="cat-eye shut" d="M12 16q2 2 4 0M21 16q2 2 4 0" />
      </svg>
      <span className="cat-say" aria-hidden="true">
        miau
      </span>
      <span className="cat-z" aria-hidden="true">
        z
      </span>
    </button>
  );
}
