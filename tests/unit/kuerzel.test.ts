import { describe, expect, it } from "vitest";

import { padKeys, shortcuts, type Shortcut } from "@/content/kuerzel";
import {
  isTypingTarget,
  matchShortcut,
  nextPhaseMode,
  nextWindow,
  stepArea,
  stepMinute,
  type KeyPress,
} from "@/lib/os/kuerzel";
import { initialWmState, wmReducer, type WmState } from "@/lib/os/windows";

const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({
  key,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  ...extra,
});

const hit = (key: string, extra?: Partial<KeyPress>) =>
  matchShortcut(shortcuts, press(key, extra))?.id ?? null;

describe("the shortcut set", () => {
  it("is the micro-pad: 14 keys in a 4 x 4 grid with the encoder in the back row", () => {
    const keys = padKeys();
    expect(keys).toHaveLength(14);
    const cells = new Set<string>();
    for (const { control } of keys) {
      for (let c = control.col; c < control.col + control.span; c++) {
        const cell = `${control.row}/${c}`;
        expect(cells.has(cell), cell).toBe(false);
        cells.add(cell);
      }
      expect(control.col + control.span - 1).toBeLessThanOrEqual(4);
    }
    expect(cells.has("1/4")).toBe(false);
    expect(cells.size).toBe(15);
    expect(keys.filter((k) => k.control.color === "cream")).toHaveLength(3);
    expect(keys.filter((k) => k.control.color === "pink")).toHaveLength(1);
    expect(keys.find((k) => k.control.color === "pink")?.control.span).toBe(2);
  });

  it("covers encoder and joystick", () => {
    const parts = shortcuts
      .map((s) => s.control)
      .filter((c) => c.kind !== "key")
      .map((c) => `${c.kind}:${"part" in c ? c.part : ""}`)
      .sort();
    expect(parts).toEqual([
      "encoder:left",
      "encoder:press",
      "encoder:right",
      "joystick:next",
      "joystick:prev",
    ]);
  });

  it("gives every key press at most one shortcut", () => {
    const combos = shortcuts.map((s) => `${s.key}${s.shift ? "+shift" : ""}`);
    expect(new Set(combos).size).toBe(combos.length);
    expect(new Set(shortcuts.map((s) => s.id)).size).toBe(shortcuts.length);
  });

  it("stays clear of browser keys: single characters, no Firefox quick find", () => {
    for (const s of shortcuts) {
      expect(s.key).toHaveLength(1);
      expect(["/", "'", " "]).not.toContain(s.key);
      expect(s.key).toBe(s.key.toLowerCase());
    }
  });
});

describe("matchShortcut", () => {
  it("matches plain keys, letters with Caps Lock too", () => {
    expect(hit("2")).toBe("arbeit");
    expect(hit("a")).toBe("anordnen");
    expect(hit("?", { shiftKey: true })).toBe("kuerzel");
    expect(hit(".")).toBe("vor");
    expect(hit("j")).toBe("bereich-vor");
    expect(hit("J", { shiftKey: true })).toBe("bereich-zurueck");
  });

  it("leaves Ctrl, Cmd and Alt to the browser", () => {
    expect(hit("a", { ctrlKey: true })).toBeNull();
    expect(hit("a", { metaKey: true })).toBeNull();
    expect(hit("a", { altKey: true })).toBeNull();
    expect(hit("2", { metaKey: true })).toBeNull();
  });

  it("ignores named keys, IME composition and unknown keys", () => {
    expect(hit("Enter")).toBeNull();
    expect(hit("ArrowUp")).toBeNull();
    expect(hit("a", { isComposing: true })).toBeNull();
    expect(hit("x")).toBeNull();
    expect(hit("A", { shiftKey: true })).toBeNull();
  });

  it("repeats only where the shortcut wants it", () => {
    expect(hit(".", { repeat: true })).toBe("vor");
    expect(hit(",", { repeat: true })).toBe("zurueck");
    expect(hit("a", { repeat: true })).toBeNull();
  });
});

describe("isTypingTarget", () => {
  it("knows fields that take text", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "input", type: "search" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(
      true,
    );
  });

  it("lets keys pass on controls without text", () => {
    expect(isTypingTarget({ tagName: "INPUT", type: "range" })).toBe(false);
    expect(isTypingTarget({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget({ tagName: "A" })).toBe(false);
  });
});

describe("steps", () => {
  it("wraps the clock around midnight", () => {
    expect(stepMinute(600, 30)).toBe(630);
    expect(stepMinute(1430, 30)).toBe(20);
    expect(stepMinute(10, -30)).toBe(1420);
  });

  it("cycles the time of day switch", () => {
    expect(nextPhaseMode("koeln")).toBe("hell");
    expect(nextPhaseMode("hell")).toBe("dunkel");
    expect(nextPhaseMode("dunkel")).toBe("koeln");
  });

  it("steps through the areas like the dock", () => {
    expect(stepArea(null, 1)).toBe("start");
    expect(stepArea(null, -1)).toBe("kontakt");
    expect(stepArea("start", 1)).toBe("arbeit");
    expect(stepArea("start", -1)).toBe("kontakt");
    expect(stepArea("kontakt", 1)).toBe("start");
  });
});

describe("nextWindow", () => {
  function state(): WmState {
    const specs = [
      { id: "kontakt", group: "kontakt", order: 0, initialZ: 10 },
      { id: "welcome", group: "start", order: 0, initialZ: 10 },
      { id: "monitor", group: "start", order: 1, initialZ: 10 },
      { id: "fuelivo", group: "arbeit", order: 0, initialZ: 10 },
      { id: "trash", group: null, order: 100, initialZ: 30 },
    ] as const;
    return specs.reduce(
      (s, spec) => wmReducer(s, { type: "register", spec }),
      initialWmState,
    );
  }

  it("starts with the first window in reading order", () => {
    expect(nextWindow(state())).toBe("welcome");
    expect(nextWindow(initialWmState)).toBeNull();
  });

  it("goes on from the front window and wraps", () => {
    const order: string[] = [];
    let s = state();
    for (let i = 0; i < 6; i++) {
      const id = nextWindow(s)!;
      order.push(id);
      s = wmReducer(s, { type: "front", id });
    }
    expect(order).toEqual([
      "welcome",
      "monitor",
      "fuelivo",
      "kontakt",
      "trash",
      "welcome",
    ]);
  });
});

it("caps fit a key: words of at most 9 letters between soft hyphens", () => {
  for (const s of padKeys() as Shortcut[])
    for (const part of (s.cap ?? s.label).split(/[\s\u00AD]/))
      expect(part.length, s.id).toBeLessThanOrEqual(9);
});
