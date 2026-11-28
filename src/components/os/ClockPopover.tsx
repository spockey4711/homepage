"use client";

import { useId } from "react";

import { useOsTime } from "./os-context";
import { TimeControls } from "./TimeControls";

/** Time travel: scrub the Cologne clock or force light or dark, and watch the wallpaper. */
export function ClockPopover({ id, onClose }: { id: string; onClose(): void }) {
  const time = useOsTime();
  const headingId = useId();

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
      <TimeControls autoFocusScrub />
    </div>
  );
}
