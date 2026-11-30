"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { legalLinks } from "@/config/navigation";
import { site } from "@/config/site";
import { cologneClock } from "@/lib/time/cologne-clock";

import { ClockPopover } from "./ClockPopover";
import { useOsTime, useShell, useWm } from "./os-context";

type Open = "none" | "system" | "clock";

/** Closes a popover on outside pointer down. */
function useOutside(
  open: boolean,
  refs: React.RefObject<HTMLElement | null>[],
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      close();
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, refs, close]);
}

/** `load` is the training load slot (TrainingLoad), streamed in per request. */
export function MenuBar({ load }: { load: ReactNode }) {
  const [open, setOpen] = useState<Open>("none");
  const { spaceLabel, openApp } = useShell();
  const { reset } = useWm();
  const time = useOsTime();
  const sysId = useId();
  const clockId = useId();
  const sysBtn = useRef<HTMLButtonElement>(null);
  const sysPop = useRef<HTMLDivElement>(null);
  const clockBtn = useRef<HTMLButtonElement>(null);
  const clockPop = useRef<HTMLDivElement>(null);
  const [refs] = useState(() => [sysBtn, sysPop, clockBtn, clockPop]);
  const close = useCallback(() => setOpen("none"), []);
  useOutside(open !== "none", refs, close);

  function closeTo(btn: React.RefObject<HTMLButtonElement | null>) {
    setOpen("none");
    btn.current?.focus();
  }

  return (
    <header className="menubar">
      <button
        ref={sysBtn}
        type="button"
        className="mb-logo"
        aria-expanded={open === "system"}
        aria-controls={sysId}
        onClick={() => setOpen(open === "system" ? "none" : "system")}
      >
        <span
          className="logo-blob"
          data-mono={site.monogram}
          aria-hidden="true"
        />
        <span className="mb-name">{site.osName}</span>
        <span className="sr-only"> Systemmenü</span>
      </button>
      <span className="mb-space" aria-hidden="true">
        <span className="mb-sep">/</span>
        <span data-testid="space-label">{spaceLabel}</span>
      </span>

      <div className="mb-right">
        {load}
        <button
          ref={clockBtn}
          className="mb-clock"
          type="button"
          aria-expanded={open === "clock"}
          aria-controls={open === "clock" ? clockId : undefined}
          onClick={() => setOpen(open === "clock" ? "none" : "clock")}
        >
          <span className="phase-dot" aria-hidden="true" />
          <span className="sr-only">Uhrzeit in </span>Köln{" "}
          <b data-testid="clock">
            {time.minute === null ? "--:--" : cologneClock.hhmm(time.minute)}
          </b>
        </button>
      </div>

      <div
        ref={sysPop}
        className="pop glass sysmenu"
        id={sysId}
        hidden={open !== "system"}
        onKeyDown={(e) => {
          if (e.key === "Escape") closeTo(sysBtn);
        }}
      >
        <ul aria-label="Systemmenü">
          <li>
            <button
              type="button"
              className="sm-item"
              onClick={() => {
                closeTo(sysBtn);
                openApp("system");
              }}
            >
              Über dieses System
            </button>
          </li>
          <li>
            <button
              type="button"
              className="sm-item"
              onClick={() => {
                // The window gives focus back to the menu button, not the hidden item.
                closeTo(sysBtn);
                openApp("bedienung");
              }}
            >
              Bedienungshilfen
            </button>
          </li>
          <li>
            <button
              type="button"
              className="sm-item"
              onClick={() => {
                reset();
                closeTo(sysBtn);
              }}
            >
              Fenster anordnen
            </button>
          </li>
          <li>
            <button
              type="button"
              className="sm-item"
              aria-haspopup="dialog"
              onClick={() => {
                // Focus the menu button first, so the dialog gives focus back to it.
                closeTo(sysBtn);
                openApp("benutzer");
              }}
            >
              Benutzer wechseln
            </button>
          </li>
          <li>
            <button
              type="button"
              className="sm-item"
              onClick={() => {
                closeTo(sysBtn);
                openApp("belegung");
              }}
            >
              Tastenbelegung
            </button>
          </li>
          {legalLinks.map(({ label, href }, i) => (
            <li key={href} className={i === 0 ? "sep" : undefined}>
              <Link
                className="sm-item"
                href={href}
                onClick={() => setOpen("none")}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* The popover itself is the header's child, no wrapper: an in-flow box here
          would be a flex item and add a gap that shifts the right side. */}
      {open === "clock" ? (
        <ClockPopover
          ref={clockPop}
          id={clockId}
          onClose={() => closeTo(clockBtn)}
        />
      ) : null}
    </header>
  );
}
