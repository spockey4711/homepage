// Keyboard shortcuts of the OS, drawn as the micro-pad (content/projekte/micro-pad.mdx):
// 14 keys in a 4 x 4 grid (three cream keys and the rotary encoder in the back row, one
// pink 2u key in the front row), a joystick and an oval recess to the left of the grid.
// The pad is not built yet; the shortcuts work on any keyboard, desktop shell only.
//
// Single keys without Ctrl, Cmd or Alt: those combinations belong to the browsers and to
// macOS text input (Alt+L is "@" on a German Mac). None of the keys here is taken by
// Chrome, Safari or Firefox ("/" and "'" open Firefox's quick find, so they are left out).
// WCAG 2.1.4: single key shortcuts can be switched off in the window, and they never fire
// while the visitor types into a field.

import type { DockGroup } from "@/lib/os/windows";

/** Apps a shortcut may open (a subset of AppId in os-context). */
export type ShortcutApp =
  "system" | "browser" | "trash" | "benutzer" | "zimmer" | "kuerzel";

export type ShortcutAction =
  /** Go to a desktop area, like a click on its dock icon. */
  | { type: "area"; group: DockGroup }
  /** Next (1) or previous (-1) area after the one in view. */
  | { type: "area-step"; dir: 1 | -1 }
  /** Open an app; "kuerzel" toggles this window. */
  | { type: "app"; app: ShortcutApp }
  /** "Fenster anordnen" from the system menu. */
  | { type: "arrange" }
  /** Bring the next window forward. */
  | { type: "next-window" }
  /** Scrub the Cologne clock by this many minutes (wraps around midnight). */
  | { type: "time-step"; minutes: number }
  /** Back to the real time, like "Echte Zeit". */
  | { type: "time-real" }
  /** Next position of the switch "Tageszeit: Köln, Hell, Dunkel". */
  | { type: "time-mode" };

export type KeyColor = "cream" | "black" | "pink";

/** Where a shortcut sits on the pad. */
export type PadControl =
  | {
      kind: "key";
      /** 1 is the back row (next to the encoder), 4 the front row. */
      row: 1 | 2 | 3 | 4;
      col: 1 | 2 | 3 | 4;
      /** Width in key units. */
      span: 1 | 2;
      color: KeyColor;
    }
  | { kind: "encoder"; part: "left" | "right" | "press" }
  | { kind: "joystick"; part: "next" | "prev" };

export type ShortcutGroup = "Bereiche" | "Fenster" | "Zeit" | "System";

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  "Bereiche",
  "Fenster",
  "Zeit",
  "System",
];

export interface Shortcut {
  id: string;
  /**
   * `KeyboardEvent.key`. Letters are lower case and match with Caps Lock too; `shift`
   * tells the upper case variant apart. Other characters match however the layout
   * reaches them ("?" is Shift+ß on German keyboards, Shift+/ on US ones).
   */
  key: string;
  shift?: boolean;
  /** As the key is written in the list and on the cap. */
  keyLabel: string;
  /** Full name: the list, the accessible name, the announcement. */
  label: string;
  /**
   * Short name on the key cap; `label` when it fits. A soft hyphen (U+00AD) marks where
   * a long word may break onto the second line.
   */
  cap?: string;
  group: ShortcutGroup;
  control: PadControl;
  action: ShortcutAction;
  /** Held down, the key repeats (scrubbing the clock). */
  repeat?: boolean;
}

/** Minutes per step of the encoder (arrow keys, one wheel notch, 15 degrees of drag). */
export const ENCODER_STEP = 5;
/** Minutes per press of "," and ".". */
export const TIME_STEP = 30;
/** Minutes per full turn of the encoder when dragged. */
export const ENCODER_TURN = 120;

const key = (
  row: 1 | 2 | 3 | 4,
  col: 1 | 2 | 3 | 4,
  color: KeyColor = "black",
  span: 1 | 2 = 1,
): PadControl => ({ kind: "key", row, col, span, color });

export const shortcuts: readonly Shortcut[] = [
  /* Back row: the three cream keys, the encoder sits in the fourth column. */
  {
    id: "home",
    key: "1",
    keyLabel: "1",
    label: "Home",
    group: "Bereiche",
    control: key(1, 1, "cream"),
    action: { type: "area", group: "start" },
  },
  {
    id: "arbeit",
    key: "2",
    keyLabel: "2",
    label: "Arbeit",
    group: "Bereiche",
    control: key(1, 2, "cream"),
    action: { type: "area", group: "arbeit" },
  },
  {
    id: "dateien",
    key: "3",
    keyLabel: "3",
    label: "Dateien",
    group: "Bereiche",
    control: key(1, 3, "cream"),
    action: { type: "area", group: "dateien" },
  },
  {
    id: "ueber",
    key: "4",
    keyLabel: "4",
    label: "Über mich",
    group: "Bereiche",
    control: key(2, 1),
    action: { type: "area", group: "ueber" },
  },
  {
    id: "kontakt",
    key: "5",
    keyLabel: "5",
    label: "Kontakt",
    group: "Bereiche",
    control: key(2, 2),
    action: { type: "area", group: "kontakt" },
  },
  {
    id: "anordnen",
    key: "a",
    keyLabel: "A",
    label: "Fenster anordnen",
    cap: "Anordnen",
    group: "Fenster",
    control: key(2, 3),
    action: { type: "arrange" },
  },
  {
    id: "wechseln",
    key: "w",
    keyLabel: "W",
    label: "Nächstes Fenster",
    cap: "Fenster",
    group: "Fenster",
    control: key(2, 4),
    action: { type: "next-window" },
  },
  {
    id: "zeitmaschine",
    key: "z",
    keyLabel: "Z",
    label: "Zeitmaschine",
    cap: "Zeit\u00ADmaschine",
    group: "System",
    control: key(3, 1),
    action: { type: "app", app: "browser" },
  },
  {
    id: "papierkorb",
    key: "p",
    keyLabel: "P",
    label: "Papierkorb",
    cap: "Papier\u00ADkorb",
    group: "System",
    control: key(3, 2),
    action: { type: "app", app: "trash" },
  },
  {
    id: "system",
    key: "i",
    keyLabel: "I",
    label: "Über dieses System",
    cap: "System",
    group: "System",
    control: key(3, 3),
    action: { type: "app", app: "system" },
  },
  {
    id: "benutzer",
    key: "u",
    keyLabel: "U",
    label: "Benutzer wechseln",
    cap: "Benutzer",
    group: "System",
    control: key(3, 4),
    action: { type: "app", app: "benutzer" },
  },
  /* Front row: a key, the pink 2u key over the middle columns, a key. */
  {
    id: "echt",
    key: "e",
    keyLabel: "E",
    label: "Echte Zeit",
    cap: "Echt",
    group: "Zeit",
    control: key(4, 1),
    action: { type: "time-real" },
  },
  {
    id: "kuerzel",
    key: "?",
    keyLabel: "?",
    label: "Tastaturkürzel",
    cap: "Kürzel",
    group: "System",
    control: key(4, 2, "pink", 2),
    action: { type: "app", app: "kuerzel" },
  },
  {
    id: "zimmer",
    key: "d",
    keyLabel: "D",
    label: "Zimmer 3D",
    cap: "Zimmer",
    group: "System",
    control: key(4, 4),
    action: { type: "app", app: "zimmer" },
  },
  /* Rotary encoder: turn to scrub the clock, press for the time of day switch. */
  {
    id: "zurueck",
    key: ",",
    keyLabel: ",",
    label: "Zeit zurückdrehen",
    group: "Zeit",
    control: { kind: "encoder", part: "left" },
    action: { type: "time-step", minutes: -TIME_STEP },
    repeat: true,
  },
  {
    id: "vor",
    key: ".",
    keyLabel: ".",
    label: "Zeit vorspulen",
    group: "Zeit",
    control: { kind: "encoder", part: "right" },
    action: { type: "time-step", minutes: TIME_STEP },
    repeat: true,
  },
  {
    id: "tageszeit",
    key: "t",
    keyLabel: "T",
    label: "Tageszeit wechseln",
    group: "Zeit",
    control: { kind: "encoder", part: "press" },
    action: { type: "time-mode" },
  },
  /* Joystick: step through the areas. */
  {
    id: "bereich-vor",
    key: "j",
    keyLabel: "J",
    label: "Nächster Bereich",
    group: "Bereiche",
    control: { kind: "joystick", part: "next" },
    action: { type: "area-step", dir: 1 },
  },
  {
    id: "bereich-zurueck",
    key: "j",
    shift: true,
    keyLabel: "Shift J",
    label: "Voriger Bereich",
    group: "Bereiche",
    control: { kind: "joystick", part: "prev" },
    action: { type: "area-step", dir: -1 },
  },
];

/** What the window says about the pad; Yannik writes it. */
export const kuerzelNote =
  "[1-2 Sätze: das micro-pad ist noch nicht gebaut, die Kürzel gehen auf jeder Tastatur, Yannik]";

export function shortcutById(id: string): Shortcut | undefined {
  return shortcuts.find((s) => s.id === id);
}

/** The keys of the pad, back row first. */
export function padKeys(): (Shortcut & {
  control: Extract<PadControl, { kind: "key" }>;
})[] {
  return shortcuts
    .filter(
      (s): s is Shortcut & { control: Extract<PadControl, { kind: "key" }> } =>
        s.control.kind === "key",
    )
    .sort(
      (a, b) =>
        a.control.row - b.control.row || a.control.col - b.control.col,
    );
}

/** The shortcut on a part of the encoder or joystick. */
export function controlShortcut(
  kind: "encoder" | "joystick",
  part: string,
): Shortcut {
  const s = shortcuts.find(
    (x) => x.control.kind === kind && x.control.part === part,
  );
  if (!s) throw new Error(`no shortcut on ${kind} ${part}`);
  return s;
}
