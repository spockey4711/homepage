// @vitest-environment node
import { describe, expect, it } from "vitest";

import { phasesFor } from "../support/phases";
import { parseTier } from "../support/tier";

// CI sets E2E_TIER=pr on pull requests and full elsewhere (.github/workflows/ci.yml).
// A typo must fail loudly: read as "full" it would quietly make every PR slow, read
// as "pr" it would quietly drop the full matrix on main.
describe("E2E tier", () => {
  it("defaults to the full matrix", () => {
    expect(parseTier(undefined)).toBe("full");
    expect(parseTier("")).toBe("full");
    expect(parseTier("full")).toBe("full");
  });

  it("reads the pull request tier", () => {
    expect(parseTier("pr")).toBe("pr");
  });

  it("rejects anything else", () => {
    expect(() => parseTier("PR")).toThrow(/E2E_TIER/);
    expect(() => parseTier("nightly")).toThrow(/E2E_TIER/);
  });

  it("covers every day phase in full and one on a pull request", () => {
    expect(phasesFor("full")).toEqual(["dawn", "day", "dusk", "night"]);
    expect(phasesFor("pr")).toEqual(["day"]);
  });
});
