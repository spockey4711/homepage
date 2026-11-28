"use client";

import { useCallback } from "react";

import type { DockGroup } from "@/lib/os/windows";
import { useActiveShell } from "@/shells/active-shell";

import { byIdOnPage } from "./on-page";
import { useWm } from "./os-context";
import { menuBarHeight } from "./use-window";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Restarts the little "here I am" bounce on a window. */
export function ping(el: HTMLElement) {
  el.classList.remove("is-pinged");
  void el.offsetWidth;
  el.classList.add("is-pinged");
  el.addEventListener("animationend", () => el.classList.remove("is-pinged"), {
    once: true,
  });
}

/** Scrolls so the window is in view at its current (possibly dragged) position. */
export function scrollToWindow(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const bar = menuBarHeight();
  const dockSpace = 110;
  const available = window.innerHeight - bar - dockSpace;
  const absTop = rect.top + window.scrollY;
  const top =
    rect.height <= available
      ? absTop - bar - (available - rect.height) / 2
      : absTop - bar - 16;
  window.scrollTo({
    top: Math.max(0, top),
    behavior: reducedMotion() ? "auto" : "smooth",
  });
}

/**
 * Dock click: brings the right window of a group forward and scrolls to where it is now.
 * Returns false if the target is not on this page, so the caller navigates instead.
 */
export function useDockActivate() {
  const wm = useWm();
  const shell = useActiveShell();

  return useCallback(
    (group: DockGroup, anchor: string, viaKeyboard: boolean): boolean => {
      const section = byIdOnPage(anchor);
      if (!section) return false;

      if (shell !== "desktop") {
        section.scrollIntoView({
          behavior: reducedMotion() ? "auto" : "smooth",
          block: "start",
        });
        return true;
      }

      const el = wm.dock(group) ?? section;
      if (!el.classList.contains("fwin")) scrollToWindow(el);
      if (el.matches("[data-win]")) ping(el);
      if (viaKeyboard) {
        const focusTarget =
          el.querySelector<HTMLElement>(".fwin .win-title, .shade") ?? el;
        focusTarget.focus({ preventScroll: true });
      }
      return true;
    },
    [wm, shell],
  );
}
