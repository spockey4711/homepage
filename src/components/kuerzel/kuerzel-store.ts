"use client";

import { useSyncExternalStore } from "react";

// Two tiny client stores for the shortcuts. Module state lives as long as the root layout
// (client navigation keeps it, a reload starts fresh): nothing is stored, like the time
// of day switch.

/* ------------------------------------------------------------------ on or off */

let enabled = true;
const enabledListeners = new Set<() => void>();

export function setShortcutsEnabled(on: boolean) {
  if (on === enabled) return;
  enabled = on;
  for (const l of enabledListeners) l();
}

export function shortcutsEnabled() {
  return enabled;
}

/** Whether single key shortcuts are on (WCAG 2.1.4: the visitor can switch them off). */
export function useShortcutsEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      enabledListeners.add(l);
      return () => enabledListeners.delete(l);
    },
    () => enabled,
    () => true,
  );
}

/* ------------------------------------------------------------------ presses */

const pressListeners = new Set<(id: string) => void>();

/** Tells the pad picture which shortcut just ran, so its key lights up. */
export function announcePress(id: string) {
  for (const l of pressListeners) l(id);
}

export function onPress(listener: (id: string) => void): () => void {
  pressListeners.add(listener);
  return () => pressListeners.delete(listener);
}
