"use client";

import { useId, type Ref } from "react";

import { useOsTime } from "./os-context";
import { TimeControls } from "./TimeControls";

/** Time travel: scrub the Cologne clock or force light or dark, and watch the wallpaper. */
export function ClockPopover({
  id,
  ref,
}: {
  id: string;
  ref?: Ref<HTMLDivElement>;
}) {
  const time = useOsTime();
  const headingId = useId();

  return (
    <div
      ref={ref}
      className="pop glass"
      id={id}
      role="dialog"
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className="pop-h">
        Köln, {time.dayLabel}
      </h2>
      <TimeControls autoFocusScrub />
    </div>
  );
}
