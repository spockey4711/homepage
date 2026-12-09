import { Suspense, type CSSProperties } from "react";

import { Window } from "@/components/os/Window";
import { readTrainingSummary } from "@/lib/training";
import {
  MONITOR_SPORTS,
  SPORT_LABEL,
  loadPercent,
  sportStatus,
  type TrainingSummary,
} from "@/lib/training/source";

/** The line through the daily values; 0 sits 2 px above the bottom so its stroke stays whole. */
function path(points: number[]) {
  const step = 280 / Math.max(1, points.length - 1);
  return points
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${(i * step).toFixed(1)} ${(62 - (v / 100) * 58).toFixed(1)}`,
    )
    .join(" ");
}

/** The rows the placeholder holds: every monitor sport, nothing measured. */
const WAITING = MONITOR_SPORTS.map((sport) => ({ sport, load: 0 }));

/**
 * What the monitor reads. Without a summary (while it streams in, or when the
 * source failed) it is a placeholder in exactly the same boxes, hidden from
 * assistive tech, so the window does not move when the numbers arrive.
 */
function MonitorReadout({ summary }: { summary: TrainingSummary | null }) {
  const d = path(summary?.daily ?? [0, 0]);
  // Strava's API agreement asks for the attribution wherever its data shows.
  const note = !summary
    ? "\u00a0"
    : summary.isDemo
      ? "Beispieldaten, später Strava"
      : "Powered by Strava";
  const sports = summary?.sports ?? WAITING;
  const last = summary?.last;

  return (
    <div
      className={summary ? "mon-readout" : "mon-readout mon-wait"}
      aria-hidden={summary ? undefined : true}
    >
      <div className="mon-head">
        <p className="mon-k">Trainingslast, 7 Tage</p>
        <p className="mon-v">
          <b>{summary ? summary.total : "--"}</b>
          <span>%</span>
        </p>
      </div>
      <svg
        className="graph"
        viewBox="0 0 280 64"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="gfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".35" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="graph-grid">
          <line x1="0" x2="280" y1="16" y2="16" />
          <line x1="0" x2="280" y1="32" y2="32" />
          <line x1="0" x2="280" y1="48" y2="48" />
        </g>
        <path fill="url(#gfill)" d={`${d} L280 64 L0 64 Z`} />
        <path className="graph-line" d={d} />
      </svg>
      <table className="procs">
        <caption className="sr-only">Prozesse nach Trainingslast</caption>
        <thead>
          <tr>
            <th scope="col">Prozess</th>
            <th scope="col">Last</th>
            <th scope="col">
              <span className="sr-only">Status</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sports.map((s) => {
            const pct = loadPercent(s.load);
            return (
              <tr key={s.sport}>
                <th scope="row">{SPORT_LABEL[s.sport]}</th>
                <td>
                  <div className="load">
                    <span
                      className="bar"
                      style={{ "--v": s.load } as CSSProperties}
                    />
                    <span className="pct">{summary ? `${pct} %` : "-- %"}</span>
                  </div>
                </td>
                <td className="st">{summary ? sportStatus(s.load) : "--"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {/* Two lines of one line each, also without a session, so the height never
          depends on it: when on the label's line, what below. Together on one line,
          the longest ("..., gestern Nachmittag") filled the width and wrapped. */}
      <p className="last-run">
        <span className="lr-k">
          Letztes Training
          {last ? <span className="lr-when"> {last.when}</span> : null}
        </span>{" "}
        {last ? `${SPORT_LABEL[last.sport]}, ${last.summary}` : "--"}
      </p>
      <p className="mon-note">{note}</p>
    </div>
  );
}

async function LiveReadout() {
  return <MonitorReadout summary={await readTrainingSummary()} />;
}

/**
 * Training load as a system monitor. The graph shows the measured load of each
 * of the last days (TrainingSummary.daily) and stands still: on real data a
 * moving line would read as a measurement that never happened.
 *
 * The window is part of the static shell; its readout is a dynamic hole that
 * streams in per request from the Strava cache (docs/adr/0006).
 */
export function SystemMonitor() {
  return (
    <Window
      id="monitor"
      domId="monitor"
      group="start"
      order={1}
      initialZ={6}
      title="Systemmonitor"
      titleAs="h2"
      className="win-monitor"
    >
      <Suspense fallback={<MonitorReadout summary={null} />}>
        <LiveReadout />
      </Suspense>
    </Window>
  );
}
