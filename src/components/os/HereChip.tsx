"use client";

import { site } from "@/config/site";
import { cologneClock, PHASE_NAME, type Phase } from "@/lib/time/cologne-clock";

import { useOsTime, useShell } from "./os-context";

const PHASES = Object.keys(PHASE_NAME) as Phase[];

/**
 * Mobile slot in the hero (docs/MOBIL-FEINPLANUNG.md, section 2): "Köln 12:10 · Tag" as a
 * glass chip, where the desktop has the menu bar clock. Nothing in it changes its width
 * on hydration: the time has a fixed box, and all phase names share one grid cell, the
 * current one picked by CSS from <html data-phase> (set before the first paint).
 * A button: it opens the "Tageszeit" sheet with the sun times, the slider and the switch.
 */
export function HereChip() {
  const { minute } = useOsTime();
  const { openApp } = useShell();
  return (
    <button
      type="button"
      className="here only-mobile"
      aria-haspopup="dialog"
      onClick={(e) => openApp("tageszeit", e.currentTarget)}
    >
      <span className="phase-dot" aria-hidden="true" />
      <span>
        {site.city}{" "}
        <b className="here-time" data-testid="here-clock">
          {minute === null ? "--:--" : cologneClock.hhmm(minute)}
        </b>
      </span>
      <span className="sr-only">, Tageszeit: </span>
      <span className="here-phase">
        {PHASES.map((p) => (
          <span key={p} data-phase-name={p}>
            {PHASE_NAME[p]}
          </span>
        ))}
      </span>
    </button>
  );
}
