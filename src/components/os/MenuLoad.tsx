"use client";

import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";

import { MONITOR_SPORTS, type TrainingSummary } from "@/lib/training/source";

import { byIdOnPage } from "./on-page";
import { ping, scrollToWindow } from "./use-dock";

/**
 * "Last" in the menu bar: the seven-day load with a mini bar per sport, a
 * shortcut to the system monitor. Without a summary (while it streams in, or
 * when the source failed) it holds the same box as a quiet placeholder, so
 * nothing in the menu bar moves when the numbers arrive (docs/adr/0006).
 */
export function MenuLoad({ summary }: { summary: TrainingSummary | null }) {
  const router = useRouter();

  if (!summary) {
    return (
      <span className="mb-load mb-load-wait" aria-hidden="true">
        <span className="mini-bars">
          {MONITOR_SPORTS.map((sport) => (
            <i key={sport} style={{ "--v": 0 } as CSSProperties} />
          ))}
        </span>
        <span className="mb-load-txt">
          Last <b>--</b>
        </span>
      </span>
    );
  }

  function goToMonitor() {
    const el = byIdOnPage("monitor");
    if (!el) {
      router.push("/#monitor");
      return;
    }
    scrollToWindow(el);
    ping(el);
    el.querySelector<HTMLElement>(".shade")?.focus({ preventScroll: true });
  }

  return (
    <button
      className="mb-load"
      type="button"
      onClick={goToMonitor}
      aria-label={`Last ${summary.total}: Trainingslast in Prozent, zum Systemmonitor`}
    >
      <span className="mini-bars" aria-hidden="true">
        {summary.sports.map((b) => (
          <i key={b.sport} style={{ "--v": b.load } as CSSProperties} />
        ))}
      </span>
      <span className="mb-load-txt" aria-hidden="true">
        Last <b>{summary.total}</b>
      </span>
    </button>
  );
}
