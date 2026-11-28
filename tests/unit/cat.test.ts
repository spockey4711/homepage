import { describe, expect, it } from "vitest";

import {
  isPerchVisible,
  pickPerch,
  settlePerch,
  type PerchCandidate,
  type PerchRect,
  type PerchViewport,
} from "@/lib/os/cat";

function rect(left: number, top: number, width: number, height = 40) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  } satisfies PerchRect;
}

function perch(id: string, r: PerchRect): PerchCandidate {
  return { id, rect: r };
}

/** A 390 x 844 phone: notch 47, home bar 34, pill centred at the bottom. */
const phone: PerchViewport = {
  width: 390,
  height: 844,
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
  obstacles: [rect(115, 754, 160, 56)],
  minWidth: 120,
};

/** The desktop as today: menu bar 70 above, dock 90 below, no floating chrome. */
const desktop: PerchViewport = {
  width: 1440,
  height: 900,
  insets: { top: 70, right: 0, bottom: 90, left: 0 },
  obstacles: [],
  minWidth: 220,
};

const first = () => 0;
const last = () => 0.999;

describe("isPerchVisible", () => {
  it("accepts a place fully inside the free viewport", () => {
    expect(isPerchVisible(rect(16, 100, 200), phone)).toBe(true);
  });

  it("rejects places under the safe area at the top or bottom", () => {
    expect(isPerchVisible(rect(16, 40, 200), phone)).toBe(false);
    expect(isPerchVisible(rect(16, 47, 200), phone)).toBe(false);
    expect(isPerchVisible(rect(16, 790, 200), phone)).toBe(false);
  });

  it("rejects places behind the pill but not beside it", () => {
    expect(isPerchVisible(rect(100, 740, 200), phone)).toBe(false);
    expect(isPerchVisible(rect(0, 740, 110), phone)).toBe(true);
  });

  it("rejects places cut off at a side", () => {
    expect(isPerchVisible(rect(-10, 100, 200), phone)).toBe(false);
    expect(isPerchVisible(rect(300, 100, 100), phone)).toBe(false);
    const notched = { ...phone, insets: { ...phone.insets, left: 44 } };
    expect(isPerchVisible(rect(20, 100, 200), notched)).toBe(false);
  });

  it("rejects places that are not rendered", () => {
    expect(isPerchVisible(rect(0, 0, 0, 0), phone)).toBe(false);
    expect(isPerchVisible(rect(16, 100, 200, 0), phone)).toBe(false);
  });

  it("keeps the menu bar and dock clear on the desktop", () => {
    expect(isPerchVisible(rect(200, 70, 600), desktop)).toBe(false);
    expect(isPerchVisible(rect(200, 71, 600), desktop)).toBe(true);
    expect(isPerchVisible(rect(200, 770, 600), desktop)).toBe(false);
    expect(isPerchVisible(rect(200, 769, 600), desktop)).toBe(true);
  });
});

describe("pickPerch", () => {
  const places = [
    perch("welcome", rect(16, 60, 300)),
    perch("fuelivo", rect(16, 400, 300)),
    perch("monitor", rect(16, 600, 300)),
  ];

  it("never picks the place the cat sits on", () => {
    expect(pickPerch(places, phone, "fuelivo", first)).toBe("welcome");
    expect(pickPerch(places, phone, "fuelivo", last)).toBe("monitor");
  });

  it("spreads the choice over the fitting places with the random number", () => {
    expect(pickPerch(places, phone, "welcome", first)).toBe("fuelivo");
    expect(pickPerch(places, phone, "welcome", () => 0.5)).toBe("monitor");
    // Math.random never returns 1, a custom source might.
    expect(pickPerch(places, phone, "welcome", () => 1)).toBe("monitor");
  });

  it("skips places narrower than the minimum width", () => {
    const narrow = [
      perch("welcome", rect(16, 100, 300)),
      perch("chip", rect(16, 300, 120)),
      perch("tab", rect(16, 500, 121)),
    ];
    expect(pickPerch(narrow, phone, "welcome", first)).toBe("tab");
    expect(pickPerch(narrow, phone, "welcome", last)).toBe("tab");
  });

  it("keeps the desktop minimum of 220 px", () => {
    const bars = [
      perch("welcome", rect(100, 200, 600)),
      perch("trash", rect(800, 200, 220)),
      perch("about", rect(800, 400, 221)),
    ];
    expect(pickPerch(bars, desktop, "welcome", first)).toBe("about");
  });

  it("skips places that are not fully visible", () => {
    const scrolled = [
      perch("welcome", rect(16, 100, 300)),
      perch("above", rect(16, -200, 300)),
      perch("behind-pill", rect(40, 760, 300)),
      perch("below", rect(16, 900, 300)),
    ];
    expect(pickPerch(scrolled, phone, "welcome", first)).toBeNull();
  });

  it("returns null without candidates, so the cat only says miau", () => {
    expect(pickPerch([], phone, "welcome", first)).toBeNull();
    expect(
      pickPerch(
        [perch("welcome", rect(16, 100, 300))],
        phone,
        "welcome",
        first,
      ),
    ).toBeNull();
  });
});

describe("settlePerch", () => {
  it("stays on a visible place, even one narrower than the minimum", () => {
    const places = [
      perch("welcome", rect(300, 60, 72)),
      perch("fuelivo", rect(16, 400, 300)),
    ];
    expect(settlePerch(places, phone, "welcome")).toBe("welcome");
  });

  it("moves to the first fitting place when its own is scrolled away", () => {
    const places = [
      perch("welcome", rect(300, -400, 72)),
      perch("narrow", rect(16, 200, 100)),
      perch("fuelivo", rect(16, 400, 300)),
      perch("monitor", rect(16, 600, 300)),
    ];
    expect(settlePerch(places, phone, "welcome")).toBe("fuelivo");
  });

  it("moves when its own place is not rendered at all", () => {
    const places = [
      perch("welcome", rect(0, 0, 0, 0)),
      perch("fuelivo", rect(16, 400, 300)),
    ];
    expect(settlePerch(places, phone, "welcome")).toBe("fuelivo");
    expect(settlePerch(places.slice(1), phone, "gone")).toBe("fuelivo");
  });

  it("stays put when nothing else is visible either", () => {
    const places = [
      perch("welcome", rect(300, -400, 72)),
      perch("fuelivo", rect(16, 1200, 300)),
    ];
    expect(settlePerch(places, phone, "welcome")).toBe("welcome");
    expect(settlePerch([], phone, "welcome")).toBe("welcome");
  });
});
