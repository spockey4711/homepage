"use client";

import { useId, type CSSProperties } from "react";

import { cologneClock, PHASE_NAME } from "@/lib/time/cologne-clock";

import { useOsTime } from "./os-context";

const pct = (m: number) => `${((m / 1440) * 100).toFixed(2)}%`;

/** Time travel: scrub the Cologne clock and watch the wallpaper change. */
export function ClockPopover({ id, onClose }: { id: string; onClose(): void }) {
  const time = useOsTime();
  const headingId = useId();
  const scrubId = useId();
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

  return (
    <div
      className="pop glass"
      id={id}
      role="dialog"
      aria-labelledby={headingId}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <h2 id={headingId} className="pop-h">
        Köln, {time.dayLabel}
      </h2>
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
        onChange={(e) => time.setOverride(Number(e.target.value))}

        autoFocus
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
            // The button disables itself; keep focus in the popover.
            document.getElementById(scrubId)?.focus();
          }}
        >
          Echte Zeit
        </button>
      </div>
    </div>
  );
}
