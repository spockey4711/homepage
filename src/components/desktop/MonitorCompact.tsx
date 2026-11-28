import type { CSSProperties } from "react";

import { SPORT_LABEL, type TrainingSummary } from "@/lib/training";

/** The load history as a line in a 80 x 24 box. */
function sparkline(points: readonly number[]): string {
  const step = 80 / Math.max(1, points.length - 1);
  return points
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${(i * step).toFixed(1)} ${(23 - (v / 100) * 22).toFixed(1)}`,
    )
    .join(" ");
}

/**
 * Mobile slot in "Über mich" (docs/MOBIL-FEINPLANUNG.md, section 2): the system monitor
 * as one line with a sparkline, the load and the demo note; it unfolds to the load per
 * sport. The full monitor stays a window on the desktop's start space.
 */
export function MonitorCompact({ summary }: { summary: TrainingSummary }) {
  return (
    <details className="mon-mini only-mobile">
      <summary>
        <span className="mon-mini-k">
          <span className="mon-mini-name">Trainingslast, 7 Tage</span>
          <span className="mon-mini-note">
            {summary.isDemo ? "Beispieldaten, später Strava" : "Quelle: Strava"}
          </span>
        </span>
        <svg
          className="mon-mini-graph"
          viewBox="0 0 80 24"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={sparkline(summary.history)} />
        </svg>
        <b className="mon-mini-v">{summary.total} %</b>
      </summary>
      <ul className="mon-mini-list">
        {summary.sports.map((s) => (
          <li key={s.sport}>
            <span>{SPORT_LABEL[s.sport]}</span>
            <span
              className="bar"
              style={{ "--v": s.load } as CSSProperties}
              aria-hidden="true"
            />
            <span className="mon-mini-pct">
              {s.paused ? "pausiert" : `${Math.round(s.load * 100)} %`}
            </span>
          </li>
        ))}
      </ul>
      {summary.last ? (
        <p className="mon-mini-last">
          Letztes Training: {SPORT_LABEL[summary.last.sport]},{" "}
          {summary.last.summary}, {summary.last.when}
        </p>
      ) : null}
    </details>
  );
}
