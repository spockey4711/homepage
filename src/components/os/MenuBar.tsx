"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { site } from "@/config/site";
import { cologneClock } from "@/lib/time/cologne-clock";
import type { TrainingSummary } from "@/lib/training";

import { ClockPopover } from "./ClockPopover";
import { useOsTime, useShell, useWm } from "./os-context";
import { ping, scrollToWindow } from "./use-dock";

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

export function MenuBar({ training }: { training: TrainingSummary | null }) {
  const [open, setOpen] = useState<Open>("none");
  const { spaceLabel, openApp } = useShell();
  const { reset } = useWm();
  const time = useOsTime();
  const router = useRouter();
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

  function goToMonitor() {
    const el = document.getElementById("monitor");
    if (!el) {
      router.push("/#monitor");
      return;
    }
    scrollToWindow(el);
    ping(el);
    el.querySelector<HTMLElement>(".shade")?.focus({ preventScroll: true });
  }

  const bars = training?.sports ?? [];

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
        {training ? (
          <button
            className="mb-load"
            type="button"
            onClick={goToMonitor}
            aria-label={`Last ${training.total}: Trainingslast in Prozent, zum Systemmonitor`}
          >
            <span className="mini-bars" aria-hidden="true">
              {bars.map((b) => (
                <i key={b.sport} style={{ "--v": b.load } as CSSProperties} />
              ))}
            </span>
            <span className="mb-load-txt" aria-hidden="true">
              Last <b>{training.total}</b>
            </span>
          </button>
        ) : null}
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
                setOpen("none");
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
                reset();
                closeTo(sysBtn);
              }}
            >
              Fenster anordnen
            </button>
          </li>
          <li className="sep">
            <Link
              className="sm-item"
              href="/impressum"
              onClick={() => setOpen("none")}
            >
              Impressum
            </Link>
          </li>
          <li>
            <Link
              className="sm-item"
              href="/datenschutz"
              onClick={() => setOpen("none")}
            >
              Datenschutz
            </Link>
          </li>
        </ul>
      </div>

      {open === "clock" ? (
        <div ref={clockPop}>
          <ClockPopover id={clockId} onClose={() => closeTo(clockBtn)} />
        </div>
      ) : null}
    </header>
  );
}
