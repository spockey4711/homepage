"use client";

import { useCallback } from "react";

import { reducedMotion } from "@/lib/a11y/settings";
import type { DockGroup } from "@/lib/os/windows";
import { useActiveShell } from "@/shells/active-shell";

import { byIdOnPage } from "./on-page";
import { useWm } from "./os-context";
import { menuBarHeight } from "./use-window";
import { windowName } from "./window-name";

/** Restarts the little "here I am" bounce on a window. */
export function ping(el: HTMLElement) {
  el.classList.remove("is-pinged");
  void el.offsetWidth;
  el.classList.add("is-pinged");
  el.addEventListener("animationend", () => el.classList.remove("is-pinged"), {
    once: true,
  });
}

const pulseTimers = new WeakMap<HTMLElement, number>();

/**
 * Lights up the frame of a window that is in front already, for a repeated dock click
 * (HOME-134): a short pulse, or with reduced motion a still highlight for 400 ms.
 */
export function pulse(el: HTMLElement) {
  el.classList.remove("is-pulsed");
  void el.offsetWidth;
  el.classList.add("is-pulsed");
  window.clearTimeout(pulseTimers.get(el));
  pulseTimers.set(
    el,
    window.setTimeout(
      () => el.classList.remove("is-pulsed"),
      reducedMotion() ? 400 : 900,
    ),
  );
}

/**
 * Scrolls so the window is in view at its current (possibly dragged) position: centred
 * with its space heading, or with `atTop` its row right below the menu bar. Cycling
 * through a group uses the latter, since the windows of a group sit side by side and
 * centring the next one would barely move the page. The whole row, so no neighbour's
 * title bar ends up cut by the menu bar.
 */
export function scrollToWindow(el: HTMLElement, { atTop = false } = {}) {
  const rect = el.getBoundingClientRect();
  const bar = menuBarHeight();
  const gap = 16;
  if (atTop) {
    let rowTop = rect.top;
    const space = el.closest(".space");
    for (const win of space?.querySelectorAll<HTMLElement>("[data-win]") ??
      []) {
      const r = win.getBoundingClientRect();
      if (r.top < rect.bottom && r.bottom > rect.top)
        rowTop = Math.min(rowTop, r.top);
    }
    window.scrollTo({
      top: Math.max(0, rowTop + window.scrollY - bar - gap),
      behavior: reducedMotion() ? "auto" : "smooth",
    });
    return;
  }
  const dockSpace = 110;
  const available = window.innerHeight - bar - dockSpace;
  // A window right under its space heading takes the heading along, so the jump never
  // stops with the heading cut in half by the menu bar.
  const heading = el.closest(".space")?.querySelector<HTMLElement>(".space-h");
  const headingRect = heading?.getBoundingClientRect();
  const blockTop =
    headingRect &&
    rect.top - headingRect.bottom >= 0 &&
    rect.top - headingRect.bottom < 80
      ? headingRect.top
      : rect.top;
  const height = rect.bottom - blockTop;
  const absTop = blockTop + window.scrollY;
  const top =
    height <= available
      ? absTop - bar - (available - height) / 2
      : absTop - bar - gap;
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

      const { element, cycled, again } = wm.dock(group);
      const el = element ?? section;
      if (!el.classList.contains("fwin")) scrollToWindow(el, { atTop: cycled });
      if (el.matches("[data-win]")) (again ? pulse : ping)(el);
      if (viaKeyboard) {
        const focusTarget =
          (el.classList.contains("fwin") ? windowName(el) : null) ??
          el.querySelector<HTMLElement>(".shade") ??
          el;
        focusTarget.focus({ preventScroll: true });
      }
      return true;
    },
    [wm, shell],
  );
}
