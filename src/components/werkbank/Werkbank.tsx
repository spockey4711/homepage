"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { Text } from "@/components/content/Text";
import { FloatingWindow } from "@/components/os/FloatingWindow";
import { useShell } from "@/components/os/os-context";
import { stationStates, werkbank, type StationState } from "@/content/werkbank";
import { useShellCapabilities } from "@/shells/active-shell";

import { BenchObject } from "./objects";

import "@/styles/werkbank-window.css";

const STATE_LABEL: Record<StationState, string> = {
  done: "erledigt",
  now: "gerade dran",
  open: "kommt noch",
};

/**
 * The window behind the live chip: the current project's stations as things on a
 * workbench seen from above (done ones lie there finished, the current one glows, the
 * rest are outlines), and below them its latest public commits as notes. The notes are
 * rendered on the server (WerkbankNotes) and come in as a slot.
 */
export function Werkbank({
  notes,
  onClose,
  leaving,
}: {
  notes: ReactNode;
  onClose(): void;
  leaving: boolean;
}) {
  const { closeApp } = useShell();
  const { modalWindows } = useShellCapabilities();
  const router = useRouter();
  const states = stationStates(werkbank.stations);
  const done = states.filter((s) => s === "done").length;
  const current = states.indexOf("now");
  const caseHref = werkbank.caseStudy
    ? `/projekte/${werkbank.caseStudy}`
    : null;

  return (
    <FloatingWindow
      id="werkbank"
      group={null}
      title="Werkbank"
      meta={werkbank.name}
      width={760}
      className="fwin-werkbank"
      bodyClassName="wb"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
      returnFocusTo=".chip-werkbank"
    >
      <div className="wb-head">
        <p className="wb-step">
          {current === -1 ? (
            <>Alle {states.length} Stationen erledigt</>
          ) : (
            <>
              Station <b>{current + 1}</b> von {states.length}
            </>
          )}
        </p>
        {caseHref ? (
          <Link
            className="wb-case"
            href={caseHref}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              // Mobile: the case study page takes over the sheet's history entry, so
              // Back leads to the page below. Desktop: its window opens over the desk.
              if (modalWindows) {
                e.preventDefault();
                closeApp("werkbank", { release: true });
                router.replace(caseHref);
                return;
              }
              closeApp("werkbank");
            }}
          >
            Case Study
          </Link>
        ) : null}
      </div>
      <Text className="wb-now">{werkbank.now}</Text>

      <div className="wb-bench">
        <div
          className="wb-progress"
          role="progressbar"
          aria-label="Fortschritt"
          aria-valuemin={0}
          aria-valuemax={states.length}
          aria-valuenow={done}
          aria-valuetext={`${done} von ${states.length} Stationen erledigt`}
          style={{ "--done": done / states.length } as React.CSSProperties}
        />
        <ol className="wb-stations" aria-label="Stationen">
          {werkbank.stations.map((s, i) => (
            <li
              key={s.label}
              className="wb-st"
              data-state={states[i]}
              aria-current={states[i] === "now" ? "step" : undefined}
            >
              <span className="wb-spot">
                <BenchObject object={s.object} />
              </span>
              <span className="wb-label">
                {s.label}
                <span className="sr-only">, {STATE_LABEL[states[i]!]}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {notes}
    </FloatingWindow>
  );
}
