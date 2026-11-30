// The time of day switch ("Tageszeit: Köln · Hell · Dunkel") and how it combines with
// the Cologne clock and `?zeit=`. Pure, so the precedence is unit tested.
//
// Precedence, strongest first:
// 1. `?zeit=` from the URL, as long as the visitor has not left it with "Echte Zeit":
//    a shared link always shows the time it names. The switch is locked meanwhile.
// 2. The switch: "Hell" forces the day phase, "Dunkel" the night phase.
// 3. "Köln": the phase of the Cologne time, real or scrubbed with the slider.
//
// The choice lives in the OS state of the root layout only (no storage, no cookie), so
// it survives client navigation and a reload starts with "Köln" again.

import { cologneClock, type Phase, type SunTimes } from "./cologne-clock";

export type PhaseMode = "koeln" | "hell" | "dunkel";

export const PHASE_MODES: readonly PhaseMode[] = ["koeln", "hell", "dunkel"];

export const PHASE_MODE_NAME: Record<PhaseMode, string> = {
  koeln: "Köln",
  hell: "Hell",
  dunkel: "Dunkel",
};

/** The phase a forced mode pins; "koeln" follows the clock. */
const FORCED: Record<PhaseMode, Phase | null> = {
  koeln: null,
  hell: "day",
  dunkel: "night",
};

export interface PhaseInput {
  mode: PhaseMode;
  /** Minutes from `?zeit=` while that still applies, else null. */
  zeit: number | null;
  /** The Cologne minute shown on the clock: scrubbed or real. */
  minute: number;
  sun: SunTimes;
}

export function resolvePhase({ mode, zeit, minute, sun }: PhaseInput): Phase {
  if (zeit !== null) return cologneClock.phaseFor(zeit, sun);
  return FORCED[mode] ?? cologneClock.phaseFor(minute, sun);
}

/**
 * The minute whose sun position lights the windows (src/styles/schatten.css). Same
 * precedence as the phase, so light and palette never disagree: "Hell" stands the sun
 * at today's solar noon, "Dunkel" at solar midnight.
 */
export function resolveSunMinute({
  mode,
  zeit,
  minute,
  sun,
}: PhaseInput): number {
  if (zeit !== null) return zeit;
  const noon = (sun.rise + sun.set) / 2;
  if (mode === "hell") return Math.round(noon);
  if (mode === "dunkel") return Math.round((noon + 720) % 1440);
  return minute;
}
