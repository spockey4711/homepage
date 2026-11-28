"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Window } from "@/components/os/Window";
import { SPORT_LABEL, type TrainingSummary } from "@/lib/training/source";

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

/**
 * Training load as a system monitor. The graph shows the measured load of each
 * of the last days (TrainingSummary.daily) and stands still: on real data a
 * moving line would read as a measurement that never happened.
 */
export function SystemMonitor({ summary }: { summary: TrainingSummary }) {
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const d = path(summary.daily);
  // Strava's API agreement asks for the attribution wherever its data shows.
  const defaultNote = summary.isDemo
    ? "Beispieldaten, später Strava"
    : "Powered by Strava";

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
      <div className="mon-head">
        <p className="mon-k">Trainingslast, 7 Tage</p>
        <p className="mon-v">
          <b>{summary.total}</b>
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
          {summary.sports.map((s) => {
            const pct = Math.round(s.load * 100);
            return (
              <tr
                key={s.sport}
                className={s.paused ? "proc-paused" : undefined}
              >
                <th scope="row">{SPORT_LABEL[s.sport]}</th>
                <td>
                  <div className="load">
                    <span
                      className="bar"
                      style={{ "--v": s.load } as CSSProperties}
                    />
                    <span className="pct">{pct} %</span>
                  </div>
                </td>
                <td className="st">
                  {s.paused ? (
                    <button
                      type="button"
                      className="resume"
                      onClick={(e) => {
                        const row = e.currentTarget.closest("tr");
                        row?.classList.remove("is-denied");
                        void row?.offsetWidth;
                        row?.classList.add("is-denied");
                        setNote(
                          `${SPORT_LABEL[s.sport]} lässt sich gerade nicht fortsetzen. Pausiert bis auf Weiteres.`,
                        );
                        window.clearTimeout(noteTimer.current);
                        noteTimer.current = window.setTimeout(
                          () => setNote(null),
                          4200,
                        );
                      }}
                    >
                      Fortsetzen
                    </button>
                  ) : (
                    "läuft"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {summary.last ? (
        <p className="last-run">
          <span className="lr-k">Letztes Training</span>{" "}
          {SPORT_LABEL[summary.last.sport]}, {summary.last.summary},{" "}
          {summary.last.when}
        </p>
      ) : null}
      <p className="mon-note" role="status">
        {note ?? defaultNote}
      </p>
    </Window>
  );
}
