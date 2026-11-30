// Keyboard shortcuts (src/content/kuerzel.ts): matching a key press and the small pure
// steps behind the actions. No DOM here, so the rules are unit tested.

import type { Shortcut } from "@/content/kuerzel";
import { PHASE_MODES, type PhaseMode } from "@/lib/time/phase-mode";

import { DOCK_GROUPS, type DockGroup, type WmState } from "./windows";

export interface KeyPress {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  isComposing?: boolean;
}

const isLetter = (k: string) => /^\p{L}$/u.test(k);

/**
 * The shortcut a key press triggers, or null. Never with Ctrl, Cmd or Alt (browser and
 * text input territory), never while an IME composes, and held keys only repeat where
 * the shortcut wants that.
 */
export function matchShortcut(
  list: readonly Shortcut[],
  e: KeyPress,
): Shortcut | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
  if (e.key.length !== 1) return null;
  const letter = isLetter(e.key);
  const key = letter ? e.key.toLowerCase() : e.key;
  const hit = list.find(
    (s) => s.key === key && (!letter || !!s.shift === e.shiftKey),
  );
  if (!hit || (e.repeat && !hit.repeat)) return null;
  return hit;
}

/** Input types that take text; everything else (checkbox, range, button) lets keys pass. */
const NON_TEXT_INPUTS = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** Whether keys on this element are typing, described without the DOM. */
export function isTypingTarget(el: {
  tagName: string;
  type?: string;
  isContentEditable?: boolean;
}): boolean {
  if (el.isContentEditable) return true;
  const tag = el.tagName.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT")
    return !NON_TEXT_INPUTS.has((el.type ?? "text").toLowerCase());
  return false;
}

/** A minute of the day moved by `delta`, wrapped around midnight. */
export function stepMinute(minute: number, delta: number): number {
  return (((minute + delta) % 1440) + 1440) % 1440;
}

/** The next position of the time of day switch. */
export function nextPhaseMode(mode: PhaseMode): PhaseMode {
  const i = PHASE_MODES.indexOf(mode);
  return PHASE_MODES[(i + 1) % PHASE_MODES.length]!;
}

/** The area after (or before) the one in view; from nowhere, the first or last one. */
export function stepArea(current: DockGroup | null, dir: 1 | -1): DockGroup {
  const n = DOCK_GROUPS.length;
  if (current === null) return DOCK_GROUPS[dir === 1 ? 0 : n - 1]!;
  const i = DOCK_GROUPS.indexOf(current);
  return DOCK_GROUPS[(i + dir + n) % n]!;
}

/**
 * The window "Nächstes Fenster" brings forward: in reading order (areas as in the dock,
 * then each window's place in its area, windows without an area last), the one after
 * the front window, wrapping around.
 */
export function nextWindow(state: WmState): string | null {
  const rank = (g: DockGroup | null) =>
    g === null ? DOCK_GROUPS.length : DOCK_GROUPS.indexOf(g);
  const ordered = Object.values(state.windows).sort(
    (a, b) =>
      rank(a.group) - rank(b.group) ||
      a.order - b.order ||
      a.id.localeCompare(b.id),
  );
  if (ordered.length === 0) return null;
  const i = ordered.findIndex((w) => w.id === state.frontId);
  return ordered[(i + 1) % ordered.length]!.id;
}
