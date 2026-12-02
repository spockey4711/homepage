import { describe, expect, it } from "vitest";

import {
  canArrange,
  clampOffset,
  initialWmState,
  isDockCycle,
  nextDockTarget,
  windowCount,
  wmReducer,
  type WmAction,
  type WmState,
} from "@/lib/os/windows";

function run(...actions: WmAction[]): WmState {
  return actions.reduce(wmReducer, initialWmState);
}

const work: WmAction[] = [
  {
    type: "register",
    spec: { id: "fuelivo", group: "arbeit", order: 0, initialZ: 4 },
  },
  {
    type: "register",
    spec: { id: "devblueprint", group: "arbeit", order: 1, initialZ: 3 },
  },
  {
    type: "register",
    spec: { id: "hockey", group: "arbeit", order: 2, initialZ: 2 },
  },
  {
    type: "register",
    spec: { id: "micro-pad", group: "arbeit", order: 3, initialZ: 1 },
  },
  {
    type: "register",
    spec: { id: "welcome", group: "start", order: 0, initialZ: 5 },
  },
];

describe("dock cycling", () => {
  it("first click raises the most recently active window of the group", () => {
    const s = run(...work);
    expect(nextDockTarget(s, "arbeit")).toBe("fuelivo");

    const touched = run(
      ...work,
      { type: "front", id: "hockey" },
      { type: "front", id: "welcome" },
    );
    expect(nextDockTarget(touched, "arbeit")).toBe("hockey");
  });

  it("further clicks cycle through the group in order and wrap around", () => {
    let s = run(...work);
    const picks: (string | null)[] = [];
    for (let i = 0; i < 5; i++) {
      s = wmReducer(s, { type: "dock", group: "arbeit" });
      picks.push(s.frontId);
    }
    expect(picks).toEqual([
      "fuelivo",
      "devblueprint",
      "hockey",
      "micro-pad",
      "fuelivo",
    ]);
  });

  it("tells a cycling click from the first one", () => {
    let s = run(...work);
    expect(isDockCycle(s, "arbeit")).toBe(false);
    s = wmReducer(s, { type: "dock", group: "arbeit" });
    expect(isDockCycle(s, "arbeit")).toBe(true);
    expect(isDockCycle(s, "start")).toBe(false);
    // A window raised by hand ends the cycle.
    s = wmReducer(s, { type: "front", id: "welcome" });
    expect(isDockCycle(s, "arbeit")).toBe(false);
  });

  it("never cycles a group with one window", () => {
    const s = run(...work, { type: "dock", group: "start" });
    expect(s.frontId).toBe("welcome");
    expect(isDockCycle(s, "start")).toBe(false);
  });

  it("starts over from the last active window after the user raised something else", () => {
    let s = run(
      ...work,
      { type: "dock", group: "arbeit" },
      { type: "dock", group: "arbeit" },
    );
    expect(s.frontId).toBe("devblueprint");
    s = wmReducer(s, { type: "front", id: "welcome" });
    s = wmReducer(s, { type: "dock", group: "arbeit" });
    expect(s.frontId).toBe("devblueprint");
  });

  it("keeps the dragged position of a window when raising it", () => {
    let s = run(
      ...work,
      { type: "move", id: "hockey", dx: 120, dy: -300 },
      { type: "front", id: "hockey" },
    );
    s = wmReducer(s, { type: "front", id: "welcome" });
    s = wmReducer(s, { type: "dock", group: "arbeit" });
    expect(s.frontId).toBe("hockey");
    expect(s.windows.hockey).toMatchObject({ dx: 120, dy: -300 });
  });

  it("unshades a window it brings forward", () => {
    const s = run(
      ...work,
      { type: "shade", id: "fuelivo" },
      { type: "dock", group: "arbeit" },
    );
    expect(s.windows.fuelivo?.shaded).toBe(false);
  });

  it("returns null for an empty group and counts windows", () => {
    const s = run(...work);
    expect(nextDockTarget(s, "dateien")).toBeNull();
    expect(windowCount(s, "arbeit")).toBe(4);
    expect(windowCount(s, "start")).toBe(1);
  });

  it("counts a case study window while it is open", () => {
    let s = run(...work, {
      type: "register",
      spec: { id: "case-fuelivo", group: "arbeit", order: 10, initialZ: 30 },
    });
    expect(windowCount(s, "arbeit")).toBe(5);
    s = wmReducer(s, { type: "unregister", id: "case-fuelivo" });
    expect(windowCount(s, "arbeit")).toBe(4);
  });
});

describe("reset", () => {
  it("puts every window back: position, stacking, shading", () => {
    let s = run(
      ...work,
      { type: "move", id: "hockey", dx: 50, dy: 60 },
      { type: "front", id: "hockey" },
      { type: "shade", id: "fuelivo" },
    );
    s = wmReducer(s, { type: "reset" });
    expect(s.windows.hockey).toMatchObject({ dx: 0, dy: 0, z: 2 });
    expect(s.windows.fuelivo?.shaded).toBe(false);
    expect(s.frontId).toBeNull();
  });

  it("has something to arrange only once a window was moved or folded", () => {
    const fresh = run(...work, { type: "front", id: "hockey" });
    expect(canArrange(fresh)).toBe(false);
    const moved = wmReducer(fresh, {
      type: "move",
      id: "hockey",
      dx: 0,
      dy: 30,
    });
    expect(canArrange(moved)).toBe(true);
    expect(canArrange(wmReducer(moved, { type: "reset" }))).toBe(false);
    expect(canArrange(wmReducer(fresh, { type: "shade", id: "fuelivo" }))).toBe(
      true,
    );
  });
});

describe("clampOffset", () => {
  const base = {
    baseLeft: 100,
    baseTop: 500,
    width: 400,
    viewportWidth: 1440,
    menuBarHeight: 38,
  };
  it("keeps at least 40 % of the window on screen sideways", () => {
    expect(clampOffset({ ...base, dx: -5000, dy: 0 }).dx).toBe(-100 - 240);
    expect(clampOffset({ ...base, dx: 5000, dy: 0 }).dx).toBe(1440 - 100 - 160);
  });
  it("never lets the title bar slide under the menu bar", () => {
    expect(clampOffset({ ...base, dx: 0, dy: -9999 }).dy).toBe(38 + 6 - 500);
    expect(clampOffset({ ...base, dx: 0, dy: 300 }).dy).toBe(300);
  });
});
