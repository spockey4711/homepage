import { describe, expect, it } from "vitest";

import { resolvePhase } from "@/lib/time/phase-mode";

// A winter day in Cologne: sunrise 08:15, sunset 16:30.
const sun = { rise: 8 * 60 + 15, set: 16 * 60 + 30 };
const NOON = 12 * 60;
const NIGHT = 23 * 60;

describe("resolvePhase", () => {
  it("follows the Cologne time in the Köln mode", () => {
    expect(resolvePhase({ mode: "koeln", zeit: null, minute: NOON, sun })).toBe(
      "day",
    );
    expect(
      resolvePhase({ mode: "koeln", zeit: null, minute: NIGHT, sun }),
    ).toBe("night");
  });

  it("puts the switch before the Cologne time", () => {
    expect(resolvePhase({ mode: "hell", zeit: null, minute: NIGHT, sun })).toBe(
      "day",
    );
    expect(
      resolvePhase({ mode: "dunkel", zeit: null, minute: NOON, sun }),
    ).toBe("night");
  });

  it("puts ?zeit before the switch", () => {
    expect(
      resolvePhase({ mode: "hell", zeit: 22 * 60 + 30, minute: NOON, sun }),
    ).toBe("night");
    expect(
      resolvePhase({ mode: "dunkel", zeit: NOON, minute: NIGHT, sun }),
    ).toBe("day");
    expect(
      resolvePhase({ mode: "koeln", zeit: 8 * 60, minute: NOON, sun }),
    ).toBe("dawn");
  });
});
