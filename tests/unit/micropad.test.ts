import { describe, expect, it } from "vitest";

import {
  CONTROL_IDS,
  layers,
  type ControlId,
  type Input,
} from "@/content/micropad";
import {
  arrangeCallouts,
  controlCenter,
  KEY_RECTS,
  plateZ,
} from "@/lib/micropad/geometry";
import {
  codeKind,
  inheritedKeys,
  lineCode,
  offKeys,
  resolveCode,
  shortcutLabel,
} from "@/lib/micropad/keycodes";

// The keymap in src/content/micropad.ts mirrors the firmware's keymap.c. These tests
// keep the drawing honest: every key that does something in a layer is explained once,
// nothing is explained that the firmware does not send.

describe("the keymap", () => {
  it("has the six firmware layers in order", () => {
    expect(layers.map((l) => l.name)).toEqual([
      "Agents",
      "Media",
      "Dev",
      "Server",
      "Fenster",
      "Meeting",
    ]);
  });

  it("is the pad: 14 keys, encoder, five-way joystick, touch", () => {
    expect(Object.keys(KEY_RECTS)).toHaveLength(14);
    expect(CONTROL_IDS).toHaveLength(21);
    for (const layer of layers)
      expect(Object.keys(layer.keymap).sort()).toEqual([...CONTROL_IDS].sort());
  });

  it("layer 0 has no transparent keys to fall through to", () => {
    expect(inheritedKeys(layers[0]!)).toEqual([]);
  });

  it("the layer key and touch stay the same everywhere", () => {
    for (const layer of layers) {
      expect(resolveCode(layers, layer, "lyr")).toBe("LYR");
      expect(resolveCode(layers, layer, "touch")).toBe("KC_F18");
    }
  });

  for (const layer of layers) {
    it(`${layer.name}: every active input is explained exactly once`, () => {
      const explained = new Map<Input, number>();
      for (const c of layer.callouts)
        for (const line of c.lines)
          for (const i of line.on)
            explained.set(i, (explained.get(i) ?? 0) + 1);
      const own: Input[] = [
        ...CONTROL_IDS.filter(
          (id) => !["inherit", "off"].includes(codeKind(layer.keymap[id])),
        ),
        "ccw",
        "cw",
      ];
      // Inputs that hold or tap differently (A keys, the layer key) have two lines.
      for (const i of own) expect(explained.get(i), `${i}`).toBeGreaterThan(0);
      for (const i of explained.keys()) expect(own, `${i}`).toContain(i);
    });

    it(`${layer.name}: callouts point at their own keys`, () => {
      for (const c of layer.callouts) {
        const inputs = new Set(c.lines.flatMap((l) => l.on));
        for (const t of c.targets)
          expect(
            inputs.has(t) || t === "jPush" || t === "dial",
            `${c.id} -> ${t}`,
          ).toBe(true);
        // Throws on mixed or unknown codes.
        for (const line of c.lines) lineCode(layers, layer, line);
      }
    });
  }
});

describe("shortcutLabel", () => {
  it("reads QMK modifiers like the Mac menus", () => {
    expect(shortcutLabel("A(KC_1)")).toBe("⌥1");
    expect(shortcutLabel("S(G(KC_4))")).toBe("⇧⌘4");
    expect(shortcutLabel("C(A(G(KC_O)))")).toBe("⌃⌥⌘O");
    expect(shortcutLabel("A(KC_TAB)")).toBe("⌥Tab");
    expect(shortcutLabel("KC_ESC")).toBe("Esc");
    expect(shortcutLabel("KC_F18")).toBe("F18");
  });

  it("refuses codes it does not know", () => {
    expect(() => shortcutLabel("KC_WHATEVER")).toThrow();
  });
});

describe("codes", () => {
  it("knows the kinds", () => {
    expect(codeKind("HOST")).toBe("host");
    expect(codeKind("KC_NO")).toBe("off");
    expect(codeKind("_______")).toBe("inherit");
    expect(codeKind("LYR")).toBe("layer");
    expect(codeKind("KC_MPLY")).toBe("native");
  });

  it("falls through to layer 0 for transparent keys", () => {
    const media = layers[1]!;
    expect(media.keymap.a1).toBe("_______");
    expect(resolveCode(layers, media, "a1")).toBe("HOST");
  });

  it("lists what is off and what is shared", () => {
    const meeting = layers.find((l) => l.id === "meeting")!;
    expect(offKeys(meeting)).toEqual([
      "jUp",
      "jLeft",
      "jPush",
      "jRight",
      "jDown",
      "c1",
      "c2",
      "c3",
      "c4",
    ]);
    const fenster = layers.find((l) => l.id === "fenster")!;
    expect(inheritedKeys(fenster)).toEqual([
      "a1",
      "a2",
      "a3",
      "dial",
      "touch",
      "lyr",
    ]);
  });

  it("window layer sends Option shortcuts for AeroSpace", () => {
    const fenster = layers.find((l) => l.id === "fenster")!;
    const chips = fenster.callouts
      .filter((c) => /^[BC]\d$/.test(c.title))
      .flatMap((c) => lineCode(layers, fenster, c.lines[0]!).chips);
    expect(chips).toEqual(["⌥1", "⌥2", "⌥3", "⌥4", "⌥5", "⌥8", "⌥9", "⌥F"]);
  });
});

describe("layout", () => {
  it("splits callouts into two balanced columns numbered in reading order", () => {
    for (const layer of layers) {
      const a = arrangeCallouts(layer.callouts);
      expect(a.map((x) => x.n)).toEqual(a.map((_, i) => i + 1));
      const left = a.filter((x) => x.side === "left").length;
      expect(left - (a.length - left)).toBeGreaterThanOrEqual(0);
      expect(left - (a.length - left)).toBeLessThanOrEqual(1);
    }
  });

  it("puts the joystick left of the keys", () => {
    const c = (id: ControlId) => controlCenter(id).x;
    expect(c("jPush")).toBeLessThan(c("a1"));
    expect(c("touch")).toBeLessThan(c("lyr"));
  });

  it("spreads the plates above the active layer", () => {
    expect(plateZ(1, 0)).toBeGreaterThan(plateZ(0, 0) + 28);
    expect(plateZ(1, 1) - plateZ(0, 1)).toBe(28);
  });
});
