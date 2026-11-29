// @vitest-environment node
import { describe, expect, it } from "vitest";

import { loadPercent, sportStatus } from "@/lib/training/source";

describe("sportStatus", () => {
  it("pauses a sport without load", () => {
    expect(sportStatus(0)).toBe("pausiert");
  });

  it("follows the percentage the monitor shows, not the raw share", () => {
    // 0.4 % rounds to "0 %": the row must not read "0 %, läuft".
    expect(loadPercent(0.004)).toBe(0);
    expect(sportStatus(0.004)).toBe("pausiert");
    expect(loadPercent(0.005)).toBe(1);
    expect(sportStatus(0.005)).toBe("läuft");
  });

  it("runs every sport with load", () => {
    for (const load of [0.01, 0.2, 0.62, 1]) {
      expect(sportStatus(load)).toBe("läuft");
    }
  });
});
