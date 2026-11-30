import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  correctionMatrix,
  feColorMatrixValues,
  SIMULATION,
  type Deficiency,
  type Matrix3,
} from "@/lib/a11y/color-filters";
import {
  a11yBootScript,
  followSystem,
  forgetOwnSettings,
  isCustomised,
  readSettings,
  reducedMotion,
  resetSettings,
  setFilter,
  setToggle,
  settingsSnapshot,
  subscribeSettings,
  syncSystemPrefs,
  SYSTEM_PREFS,
} from "@/lib/a11y/settings";

type Vec = [number, number, number];
const apply = (m: Matrix3, c: Vec): Vec =>
  m.map((row) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2]) as Vec;
const distance = (a: Vec, b: Vec) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const DEFICIENCIES: Deficiency[] = ["protanopia", "deuteranopia", "tritanopia"];

describe("colour filters", () => {
  it.each(DEFICIENCIES)("keeps greys grey (%s)", (d) => {
    for (const v of [0, 0.2, 0.5, 1]) {
      const out = apply(correctionMatrix(d), [v, v, v]);
      for (const ch of out) expect(ch).toBeCloseTo(v, 4);
    }
  });

  // Pairs a person with the deficiency confuses: after the correction they see them
  // further apart than without it.
  it.each([
    ["protanopia", [0.8, 0.2, 0.1], [0.35, 0.5, 0.1]],
    ["deuteranopia", [0.8, 0.2, 0.1], [0.35, 0.5, 0.1]],
    ["tritanopia", [0.2, 0.4, 0.9], [0.2, 0.55, 0.45]],
  ] as [Deficiency, Vec, Vec][])("separates colours %s confuses", (d, a, b) => {
    const sim = SIMULATION[d];
    const m = correctionMatrix(d);
    const before = distance(apply(sim, a), apply(sim, b));
    const after = distance(apply(sim, apply(m, a)), apply(sim, apply(m, b)));
    expect(after).toBeGreaterThan(before * 1.5);
  });

  it("writes a 4x5 feColorMatrix that leaves alpha alone", () => {
    const values = feColorMatrixValues(correctionMatrix("protanopia"))
      .trim()
      .split(/\s+/)
      .map(Number);
    expect(values).toHaveLength(20);
    expect(values.every(Number.isFinite)).toBe(true);
    expect(values.slice(15)).toEqual([0, 0, 0, 1, 0]);
    expect([values[3], values[4], values[8], values[9]]).toEqual([0, 0, 0, 0]);
  });
});

/** Media queries that match, switchable, with change events. */
function fakeMedia(initial: string[]) {
  const on = new Set(initial);
  const lists = new Map<string, Set<() => void>>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return on.has(query);
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => {
      if (!lists.has(query)) lists.set(query, new Set());
      lists.get(query)!.add(fn);
    },
    removeEventListener: (_: string, fn: () => void) =>
      lists.get(query)?.delete(fn),
  }));
  return {
    set(query: string, value: boolean) {
      if (value) on.add(query);
      else on.delete(query);
      for (const fn of lists.get(query) ?? []) fn();
    },
  };
}

const MOTION = "(prefers-reduced-motion: reduce)";
const CONTRAST = "(prefers-contrast: more)";
const root = document.documentElement;

describe("display settings", () => {
  beforeEach(() => {
    for (const key of Object.keys(root.dataset)) delete root.dataset[key];
    forgetOwnSettings();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts from the system settings in the boot script", () => {
    fakeMedia([MOTION]);
    new Function(a11yBootScript)();
    expect(root.dataset).toMatchObject({
      motion: "reduce",
      transparency: "full",
      contrast: "normal",
    });
    expect(readSettings(root)).toEqual({
      motion: true,
      transparency: false,
      contrast: false,
      text: false,
      filter: "none",
    });
  });

  it("survives a browser without matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    syncSystemPrefs(SYSTEM_PREFS, []);
    expect(readSettings(root).motion).toBe(false);
  });

  it("lets the visitor override the system in both directions", () => {
    fakeMedia([MOTION]);
    syncSystemPrefs(SYSTEM_PREFS, []);
    expect(reducedMotion()).toBe(true);
    setToggle("motion", false);
    expect(root.dataset.motion).toBe("full");
    expect(reducedMotion()).toBe(false);
    setToggle("contrast", true);
    expect(root.dataset.contrast).toBe("more");
    expect(isCustomised(root)).toBe(true);
  });

  it("follows system changes only for settings the visitor left alone", () => {
    const media = fakeMedia([]);
    syncSystemPrefs(SYSTEM_PREFS, []);
    const stop = followSystem();
    setToggle("motion", false);
    media.set(MOTION, true);
    media.set(CONTRAST, true);
    expect(root.dataset.motion).toBe("full");
    expect(root.dataset.contrast).toBe("more");
    stop();
    media.set(CONTRAST, false);
    expect(root.dataset.contrast).toBe("more");
  });

  it("sets text size and filter and resets everything to the system", () => {
    fakeMedia([CONTRAST]);
    syncSystemPrefs(SYSTEM_PREFS, []);
    expect(isCustomised(root)).toBe(false);
    setToggle("text", true);
    setFilter("deuteranopia");
    setToggle("contrast", false);
    expect(readSettings(root)).toMatchObject({
      text: true,
      filter: "deuteranopia",
      contrast: false,
    });
    resetSettings();
    expect(root.dataset.text).toBeUndefined();
    expect(root.dataset.filter).toBeUndefined();
    expect(readSettings(root).contrast).toBe(true);
    expect(isCustomised(root)).toBe(false);
  });

  it("ignores an unknown filter value", () => {
    root.dataset.filter = "sepia";
    expect(readSettings(root).filter).toBe("none");
  });

  it("notifies subscribers with a changed snapshot", () => {
    fakeMedia([]);
    syncSystemPrefs(SYSTEM_PREFS, []);
    const seen: string[] = [];
    const stop = subscribeSettings(() => seen.push(settingsSnapshot()));
    const before = settingsSnapshot();
    setToggle("transparency", true);
    setFilter("none");
    stop();
    setToggle("text", true);
    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(before);
  });

  it("falls back to the media query before the boot script ran", () => {
    fakeMedia([MOTION]);
    expect(reducedMotion()).toBe(true);
  });
});
