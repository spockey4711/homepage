"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { reducedMotion } from "@/lib/a11y/settings";
import {
  pickPerch,
  settlePerch,
  type Insets,
  type PerchCandidate,
  type PerchViewport,
} from "@/lib/os/cat";
import { useActiveShell, useShellCapabilities } from "@/shells/active-shell";
import type { ShellId } from "@/shells/types";

import { useOsTime, useShell } from "./os-context";

const JUMP_DELAY_MS = 450;

/** Desktop: the menu bar (--bar-h) above, the dock below. */
const DESKTOP_CHROME: Insets = { top: 44, right: 0, bottom: 90, left: 0 };

/** Floating chrome the cat keeps clear of: the ywOS pill. */
const OBSTACLES = ".pill-nav";

function safeArea(): Insets {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;inset:0 auto auto 0;visibility:hidden;pointer-events:none;" +
    "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) " +
    "env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(probe);
  const s = getComputedStyle(probe);
  const insets = {
    top: parseFloat(s.paddingTop) || 0,
    right: parseFloat(s.paddingRight) || 0,
    bottom: parseFloat(s.paddingBottom) || 0,
    left: parseFloat(s.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
}

function perchViewport(shell: ShellId, minWidth: number): PerchViewport {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    insets: shell === "desktop" ? DESKTOP_CHROME : safeArea(),
    obstacles: Array.from(document.querySelectorAll(OBSTACLES))
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0),
    minWidth,
  };
}

/**
 * The surface the cat sits on in a window: its title bar, or on the phone, where the
 * bar of a work card dissolves into the card, the card's tab (the meta). The shell's CSS
 * takes a window out of the running with `--perch: none` on its bar.
 */
function surfaceOf(win: HTMLElement): HTMLElement | null {
  const bar = win.querySelector<HTMLElement>(":scope > .win-bar");
  if (!bar) return null;
  const style = getComputedStyle(bar);
  if (style.getPropertyValue("--perch").trim() === "none") return null;
  if (style.display !== "contents") return bar;
  return bar.querySelector<HTMLElement>(":scope > .win-meta");
}

/**
 * Every place the cat could sit on, in document order. A place is its surface plus the
 * seat where the shell's CSS puts the cat (the cat itself, or the empty `.cat-seat`
 * standing in for it), so it only counts when the whole cat would be visible.
 */
function perchCandidates(): PerchCandidate[] {
  const candidates: PerchCandidate[] = [];
  for (const win of document.querySelectorAll<HTMLElement>("[data-win]")) {
    const surface = surfaceOf(win);
    if (!surface) continue;
    const s = surface.getBoundingClientRect();
    const seat = win
      .querySelector(":scope > .win-bar :is(.cat, .cat-seat)")
      ?.getBoundingClientRect();
    const top = Math.min(s.top, seat?.top ?? s.top);
    const right = Math.max(s.right, seat?.right ?? s.right);
    const bottom = Math.max(s.bottom, seat?.bottom ?? s.bottom);
    const left = Math.min(s.left, seat?.left ?? s.left);
    candidates.push({
      id: win.dataset.win!,
      rect:
        s.width > 0 && s.height > 0
          ? {
              top,
              right,
              bottom,
              left,
              width: right - left,
              height: bottom - top,
            }
          : s,
    });
  }
  return candidates;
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
  const shell = useActiveShell();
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

  // Its place is not visible (not rendered, scrolled away): move to the first visible
  // one without a jump. Waits for the shell, which is unknown during hydration.
  useLayoutEffect(() => {
    if (!shell) return;
    const to = settlePerch(
      perchCandidates(),
      perchViewport(shell, catPerchMinWidth),
      catOn,
    );
    if (to !== catOn) moveCat(to, null);
  }, [shell, catPerchMinWidth, catOn, moveCat]);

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
    if (!shell) return;
    const target = pickPerch(
      perchCandidates(),
      perchViewport(shell, catPerchMinWidth),
      catOn,
      Math.random,
    );
    // No place to go: it only says "miau" and never scrolls the page.
    if (!target) return;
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

/**
 * Keeps the cat in the OS. The cat only exists inside the window it sits on, so when that
 * window goes (an app or a case study closed, a page left), no cat is left to find a new
 * place. Lives outside every window and, after such a change, seats the cat on the first
 * fitting place if no cat is visible anymore.
 *
 * A passive effect, rendered after the apps: measuring forces a layout, and a layout in
 * the commit that opens a sheet would move focus off the opener it hides (the pill)
 * before the sheet has noted where to return focus to.
 */
export function CatKeeper() {
  const { catOn, moveCat, openApps } = useShell();
  const { catPerchMinWidth } = useShellCapabilities();
  const shell = useActiveShell();
  const pathname = usePathname();

  useEffect(() => {
    if (!shell) return;
    const visible = Array.from(
      document.querySelectorAll<HTMLElement>(".cat"),
    ).some((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (visible) return;
    const to = settlePerch(
      perchCandidates(),
      perchViewport(shell, catPerchMinWidth),
      catOn,
    );
    if (to !== catOn) moveCat(to, null);
  }, [shell, catPerchMinWidth, catOn, moveCat, openApps, pathname]);

  return null;
}

/** Where the cat sits in a window's bar, or an empty stand-in the cat can be measured by. */
export function CatSeat({ taken }: { taken: boolean }) {
  return taken ? <Cat /> : <span className="cat-seat" aria-hidden="true" />;
}
