import { cologneClock, type Phase } from "@/lib/time/cologne-clock";

import { E2E_TIER, type Tier } from "./tier";

const ALL_PHASES = [
  "dawn",
  "day",
  "dusk",
  "night",
] as const satisfies readonly Phase[];

/** The day phases a test covers in the given tier: all four, or "day" on a pull request. */
export function phasesFor(tier: Tier): readonly Phase[] {
  return tier === "pr" ? ["day"] : ALL_PHASES;
}

/**
 * The day phases a test that loops over phases covers in this run (tests/support/tier.ts).
 * Loop over this instead of listing phases, so the pull request run stays short.
 */
export const PHASES = phasesFor(E2E_TIER);

/** A ?zeit= value that lies in the given day phase in Cologne today. */
export function zeitIn(phase: Phase): string {
  const sun = cologneClock.sunTimes(cologneClock.cologneDay(new Date()));
  const min = {
    dawn: sun.rise + 10,
    day: 12 * 60,
    dusk: sun.set,
    night: 23 * 60,
  }[phase];
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
