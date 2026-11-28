"use client";

import { useId, useState, type CSSProperties } from "react";

import { cologneClock, PHASE_NAME } from "@/lib/time/cologne-clock";
import {
  PHASE_MODE_NAME,
  PHASE_MODES,
  type PhaseMode,
} from "@/lib/time/phase-mode";

import { useOsTime } from "./os-context";

const pct = (m: number) => `${((m / 1440) * 100).toFixed(2)}%`;

/** What the live region says after the switch moved. */
const ANNOUNCE: Record<PhaseMode, string> = {
  koeln: "Tageszeit folgt Köln",
  hell: "Tageszeit hell, Tag erzwungen",
  dunkel: "Tageszeit dunkel, Nacht erzwungen",
};

/**
 * Sun times, the slider that scrubs the Cologne day and the switch "Tageszeit: Köln ·
 * Hell · Dunkel". The body of the menu bar's clock popover and of the mobile sheet.
 */
export function TimeControls({ autoFocusScrub = false }) {
  const time = useOsTime();
  const scrubId = useId();
  const modeName = useId();
  const legendId = useId();
  const lockId = useId();
  const [said, setSaid] = useState("");
  const { sun } = time;
  const hhmm = cologneClock.hhmm;

  const gradient = sun
    ? `linear-gradient(90deg, var(--sky-night) 0 ${pct(sun.rise - 40)}, var(--sky-dawn) ${pct(sun.rise + 20)}, var(--sky-day) ${pct(sun.rise + 90)} ${pct(sun.set - 70)}, var(--sky-dusk) ${pct(sun.set)}, var(--sky-night) ${pct(sun.set + 60)} 100%)`
    : undefined;
  const labels = sun
    ? [
        0,
        (sun.rise + 10) / 1440,
        (sun.rise + sun.set) / 2 / 1440,
        (sun.set - 5) / 1440,
        1,
      ]
    : [0, 0.3, 0.5, 0.75, 1];

  function chooseMode(mode: PhaseMode) {
    time.setMode(mode);
    setSaid(ANNOUNCE[mode]);
  }

  return (
    <>
      <p className="pop-sun">
        <span>
          Aufgang <b>{sun ? hhmm(sun.rise) : "--:--"}</b>
        </span>
        <span>
          Untergang <b>{sun ? hhmm(sun.set) : "--:--"}</b>
        </span>
      </p>
      <label className="scrub-l" htmlFor={scrubId}>
        Uhrzeit vorspulen{" "}
        <output htmlFor={scrubId}>
          {time.minute === null ? "--:--" : hhmm(time.minute)}
        </output>
      </label>
      <input
        type="range"
        id={scrubId}
        className="scrub"
        min={0}
        max={1439}
        step={5}
        value={time.minute ?? 720}
        aria-valuetext={time.minute === null ? undefined : hhmm(time.minute)}
        style={
          gradient ? ({ "--scrub-grad": gradient } as CSSProperties) : undefined
        }
        onChange={(e) => {
          const wasForced = time.mode !== "koeln" && !time.zeitLocked;
          time.setOverride(Number(e.target.value));
          if (wasForced) setSaid(ANNOUNCE.koeln);
        }}
        autoFocus={autoFocusScrub}
      />
      <div className="phase-strip" aria-hidden="true">
        {["Nacht", "Morgen", "Tag", "Abend", "Nacht"].map((label, i) => (
          <span
            key={i}
            style={{ left: `${((labels[i] ?? 0) * 100).toFixed(1)}%` }}
          >
            {label}
          </span>
        ))}
      </div>
      <fieldset
        className="seg-field"
        role="radiogroup"
        aria-labelledby={legendId}
        aria-describedby={time.zeitLocked ? lockId : undefined}
        disabled={time.zeitLocked}
      >
        <legend id={legendId} className="seg-l">
          Tageszeit
        </legend>
        <div className="seg">
          {PHASE_MODES.map((m) => (
            <label key={m} className="seg-opt">
              <input
                type="radio"
                name={modeName}
                value={m}
                checked={time.mode === m}
                onChange={() => chooseMode(m)}
              />
              <span>{PHASE_MODE_NAME[m]}</span>
            </label>
          ))}
        </div>
        {time.zeitLocked ? (
          <p className="seg-lock" id={lockId}>
            Die Adresse legt die Uhrzeit fest. Echte Zeit gibt den Schalter
            frei.
          </p>
        ) : null}
      </fieldset>
      <p className="sr-only" role="status">
        {said}
      </p>
      <div className="pop-row">
        <span className="pop-phase">
          Phase: <b>{time.phase ? PHASE_NAME[time.phase] : "Tag"}</b>
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-s"
          disabled={time.override === null}
          onClick={() => {
            time.setOverride(null);
            // The button disables itself; keep focus in the controls.
            document.getElementById(scrubId)?.focus();
          }}
        >
          Echte Zeit
        </button>
      </div>
    </>
  );
}
