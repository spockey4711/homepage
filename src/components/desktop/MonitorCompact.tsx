import { Suspense, type CSSProperties } from "react";

import {
  SPORT_LABEL,
  loadPercent,
  readTrainingSummary,
  type TrainingSummary,
} from "@/lib/training";

/** The daily load as a line in a 80 x 24 box. */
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
function CompactReadout({ summary }: { summary: TrainingSummary }) {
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
          <path d={sparkline(summary.daily)} />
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
            <span className="mon-mini-pct">{loadPercent(s.load)} %</span>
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

/**
 * The closed line while the numbers stream in, or when the source failed: the
 * same box, inert, so it can neither be opened nor read out half empty.
 */
function CompactWaiting() {
  return (
    <details className="mon-mini mon-wait only-mobile" inert>
      <summary>
        <span className="mon-mini-k">
          <span className="mon-mini-name">Trainingslast, 7 Tage</span>
          <span className="mon-mini-note">{"\u00a0"}</span>
        </span>
        <svg
          className="mon-mini-graph"
          viewBox="0 0 80 24"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={sparkline([0, 0])} />
        </svg>
        <b className="mon-mini-v">-- %</b>
      </summary>
    </details>
  );
}

async function LiveCompact() {
  const summary = await readTrainingSummary();
  return summary ? <CompactReadout summary={summary} /> : <CompactWaiting />;
}

/** The compact monitor as a dynamic hole in the static shell (docs/adr/0006). */
export function MonitorCompact() {
  return (
    <Suspense fallback={<CompactWaiting />}>
      <LiveCompact />
    </Suspense>
  );
}
