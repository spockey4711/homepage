// QMK key codes of the micro-pad keymap (src/content/micropad.ts), read for people:
// "A(KC_1)" is Option+1 on the Mac, "HOST" goes to the daemon micropadd.

import type {
  CalloutLine,
  ControlId,
  Input,
  PadLayer,
} from "@/content/micropad";
import { CONTROL_IDS } from "@/content/micropad";

export type CodeKind = "native" | "host" | "off" | "inherit" | "layer";

export const TRANSPARENT = "_______";

/** Mac modifier symbols in Apple's order: Control, Option, Shift, Command. */
const MOD_ORDER = ["C", "A", "S", "G"] as const;
const MOD_SYMBOL: Record<(typeof MOD_ORDER)[number], string> = {
  C: "⌃",
  A: "⌥",
  S: "⇧",
  G: "⌘",
};

/** Keys whose code is a function key on the Mac rather than a character. */
const SPECIAL: Record<string, string> = {
  KC_ESC: "Esc",
  KC_TAB: "Tab",
  KC_F18: "F18",
  KC_MPLY: "Play",
  KC_MPRV: "Zurück",
  KC_MNXT: "Weiter",
  KC_VOLU: "Lauter",
  KC_VOLD: "Leiser",
  KC_MUTE: "Stumm",
  KC_BRIU: "Heller",
  KC_BRID: "Dunkler",
  MS_WHLU: "Rad hoch",
  MS_WHLD: "Rad runter",
};

function baseKey(code: string): string {
  if (code in SPECIAL) return SPECIAL[code]!;
  const m = /^KC_([A-Z0-9])$/.exec(code);
  if (m) return m[1]!;
  throw new Error(`unknown key code ${code}`);
}

/** "S(G(KC_4))" -> "⇧⌘4". Throws on a code this file does not know. */
export function shortcutLabel(code: string): string {
  const mods = new Set<string>();
  let rest = code;
  for (;;) {
    const m = /^([CASG])\((.*)\)$/.exec(rest);
    if (!m) break;
    mods.add(m[1]!);
    rest = m[2]!;
  }
  const symbols = MOD_ORDER.filter((mod) => mods.has(mod))
    .map((mod) => MOD_SYMBOL[mod])
    .join("");
  return symbols + baseKey(rest);
}

export function codeKind(code: string): CodeKind {
  if (code === "HOST") return "host";
  if (code === "KC_NO") return "off";
  if (code === TRANSPARENT) return "inherit";
  if (code === "LYR") return "layer";
  return "native";
}

/** The code an input sends in a layer; transparent keys fall through to layer 0. */
export function resolveCode(
  all: readonly PadLayer[],
  layer: PadLayer,
  input: Input,
): string {
  const own =
    input === "ccw" || input === "cw"
      ? layer.encoder[input]
      : layer.keymap[input];
  if (own !== TRANSPARENT) return own;
  const base = all[0]!;
  return input === "ccw" || input === "cw"
    ? base.encoder[input]
    : base.keymap[input];
}

export interface LineCode {
  kind: Exclude<CodeKind, "inherit">;
  /** Shortcut chips of a native line ("⌥1"), empty otherwise. */
  chips: string[];
}

/** What a callout line sends: native shortcuts, the daemon, or the layer key. */
export function lineCode(
  all: readonly PadLayer[],
  layer: PadLayer,
  line: CalloutLine,
): LineCode {
  const codes = line.on.map((i) => resolveCode(all, layer, i));
  const kinds = new Set(codes.map(codeKind));
  if (kinds.size !== 1)
    throw new Error(`mixed codes in ${layer.id}: ${codes.join(", ")}`);
  const kind = [...kinds][0] as LineCode["kind"];
  const chips = kind === "native" ? [...new Set(codes.map(shortcutLabel))] : [];
  return { kind, chips };
}

/** Keys of a layer that keep their layer 0 function. */
export function inheritedKeys(layer: PadLayer): ControlId[] {
  return CONTROL_IDS.filter((id) => layer.keymap[id] === TRANSPARENT);
}

/** Keys switched off in a layer (KC_NO). */
export function offKeys(layer: PadLayer): ControlId[] {
  return CONTROL_IDS.filter((id) => layer.keymap[id] === "KC_NO");
}
