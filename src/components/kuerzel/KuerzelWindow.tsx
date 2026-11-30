"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { FloatingWindow } from "@/components/os/FloatingWindow";
import { useOsTime } from "@/components/os/os-context";
import {
  controlShortcut,
  ENCODER_STEP,
  ENCODER_TURN,
  kuerzelNote,
  padKeys,
  shortcuts,
  type Shortcut,
} from "@/content/kuerzel";
import { isPlaceholder } from "@/lib/content/placeholder";
import { cologneClock } from "@/lib/time/cologne-clock";

import {
  onPress,
  setShortcutsEnabled,
  useShortcutsEnabled,
} from "./kuerzel-store";
import { useRunShortcut } from "./use-run-shortcut";

/** Which drawn part lights up for a shortcut: its key, the encoder or the joystick. */
function partOf(s: Shortcut): string {
  return s.control.kind === "key" ? s.id : s.control.kind;
}

/** Restarts the light-up animation on an element. */
function light(el: Element) {
  el.classList.remove("is-lit");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("is-lit");
}

/** Degrees of drag per encoder step. */
const STEP_DEG = (360 / ENCODER_TURN) * ENCODER_STEP;
/** Wheel distance (px) per encoder step. */
const WHEEL_STEP = 40;

const encoderLeft = controlShortcut("encoder", "left");
const encoderRight = controlShortcut("encoder", "right");
const encoderPress = controlShortcut("encoder", "press");
const stickNext = controlShortcut("joystick", "next");
const stickPrev = controlShortcut("joystick", "prev");

const ariaKeys = (s: Shortcut) =>
  s.shift ? `Shift+${s.key.toUpperCase()}` : s.key;

/**
 * "Tastaturkürzel": the micro-pad drawn in CSS, each key labelled with what it does in
 * the OS. Keys are buttons that run their action; the encoder is a slider that scrubs
 * the Cologne clock (drag, wheel, arrow keys). A shortcut pressed on the keyboard lights
 * its key. The pad itself is not built yet: nothing here says it controls the site.
 */
export function KuerzelWindow({
  onClose,
  leaving,
}: {
  onClose(): void;
  leaving: boolean;
}) {
  const run = useRunShortcut();
  const time = useOsTime();
  const enabled = useShortcutsEnabled();
  const padRef = useRef<HTMLDivElement>(null);
  const encoderRef = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState("");
  const switchId = useId();
  const noteId = useId();

  // Light the drawn part (and its legend row) of every shortcut that runs.
  useEffect(
    () =>
      onPress((id) => {
        const s = shortcuts.find((x) => x.id === id);
        const pad = padRef.current;
        if (!s || !pad) return;
        pad
          .querySelectorAll(`[data-part="${partOf(s)}"], [data-row="${s.id}"]`)
          .forEach(light);
      }),
    [],
  );

  function press(s: Shortcut) {
    const message = run(s);
    if (message) setSaid(message);
  }

  /* encoder: one step of ENCODER_STEP minutes, signed */
  const minute = time.minute;
  function turn(steps: number) {
    if (minute === null || steps === 0) return;
    // Light the encoder like "," and "." do, but by the encoder's own step.
    press({
      ...(steps > 0 ? encoderRight : encoderLeft),
      action: { type: "time-step", minutes: steps * ENCODER_STEP },
    });
  }

  const drag = useRef<{
    pointer: number;
    angle: number;
    rest: number;
    moved: number;
  } | null>(null);
  function angleAt(e: PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return (
      (Math.atan2(
        e.clientY - (r.top + r.height / 2),
        e.clientX - (r.left + r.width / 2),
      ) *
        180) /
      Math.PI
    );
  }
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    drag.current = {
      pointer: e.pointerId,
      angle: angleAt(e),
      rest: 0,
      moved: 0,
    };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const a = angleAt(e);
    // Shortest way round, so crossing the 180 degree seam does not jump.
    const delta = ((a - d.angle + 540) % 360) - 180;
    d.angle = a;
    d.moved += Math.abs(delta);
    d.rest += delta;
    const steps = Math.trunc(d.rest / STEP_DEG);
    if (steps !== 0) {
      d.rest -= steps * STEP_DEG;
      turn(steps);
    }
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    // A click without turning presses the encoder.
    if (e.type === "pointerup" && d.moved < STEP_DEG / 2) press(encoderPress);
  }
  function onEncoderKey(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 60 / ENCODER_STEP,
      PageDown: -60 / ENCODER_STEP,
    };
    if (e.key in steps) {
      e.preventDefault();
      turn(steps[e.key]!);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      press(encoderPress);
    }
  }

  // The wheel turns the encoder: a non-passive listener, so the page does not scroll.
  const turnRef = useRef(turn);
  useEffect(() => {
    turnRef.current = turn;
  });
  useEffect(() => {
    const el = encoderRef.current;
    if (!el) return;
    let rest = 0;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      rest -= e.deltaMode === 1 ? e.deltaY * WHEEL_STEP : e.deltaY;
      const steps = Math.trunc(rest / WHEEL_STEP);
      if (steps !== 0) {
        rest -= steps * WHEEL_STEP;
        turnRef.current(steps);
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const hhmm = minute === null ? "--:--" : cologneClock.hhmm(minute);
  const turnDeg =
    minute === null ? 0 : ((minute % ENCODER_TURN) / ENCODER_TURN) * 360;

  return (
    <FloatingWindow
      id="kuerzel"
      group={null}
      title="Tastaturkürzel"
      meta="micro-pad"
      width={800}
      className="fwin-kuerzel"
      bodyClassName="kz"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
      returnFocusTo=".mb-logo"
    >
      <div className="kz-in" ref={padRef}>
        <div
          className="kz-pad"
          role="group"
          aria-label="micro-pad"
          data-off={enabled ? undefined : ""}
        >
          <div className="kz-left">
            <button
              type="button"
              className="kz-stick"
              data-part="joystick"
              aria-keyshortcuts={`${ariaKeys(stickNext)} ${ariaKeys(stickPrev)}`}
              onClick={(e) => press(e.shiftKey ? stickPrev : stickNext)}
            >
              <span className="sr-only">Joystick, {stickNext.label}</span>
            </button>
            <span className="kz-slot" aria-hidden="true" />
          </div>
          <div className="kz-grid">
            {padKeys().map((s) => (
              <button
                key={s.id}
                type="button"
                className={`kz-key kz-${s.control.color}`}
                data-part={s.id}
                style={
                  {
                    gridRow: s.control.row,
                    gridColumn: `${s.control.col} / span ${s.control.span}`,
                  } as CSSProperties
                }
                aria-keyshortcuts={ariaKeys(s)}
                onClick={() => press(s)}
              >
                <kbd className="kz-char" aria-hidden="true">
                  {s.keyLabel}
                </kbd>
                <span className="kz-cap">
                  {s.cap ? (
                    <>
                      <span aria-hidden="true">{s.cap}</span>
                      <span className="sr-only">{s.label}</span>
                    </>
                  ) : (
                    s.label
                  )}
                </span>
              </button>
            ))}
            <div
              ref={encoderRef}
              className="kz-encoder"
              data-part="encoder"
              role="slider"
              tabIndex={0}
              aria-label="Drehregler, Uhrzeit in Köln"
              aria-valuemin={0}
              aria-valuemax={1439}
              aria-valuenow={minute ?? undefined}
              aria-valuetext={minute === null ? undefined : hhmm}
              aria-keyshortcuts={`${encoderLeft.key} ${encoderRight.key} ${encoderPress.key}`}
              style={{ "--turn": `${turnDeg}deg` } as CSSProperties}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onEncoderKey}
            >
              <span className="kz-knob" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="kz-side">
          <section className="kz-legend" aria-labelledby={`${noteId}-enc`}>
            <h3 id={`${noteId}-enc`}>
              Drehregler <span className="kz-now">Köln {hhmm}</span>
            </h3>
            <ul>
              {[encoderLeft, encoderRight, encoderPress].map((s) => (
                <li key={s.id} data-row={s.id}>
                  <kbd>{s.keyLabel}</kbd>
                  {s.label}
                </li>
              ))}
            </ul>
          </section>
          <section className="kz-legend" aria-labelledby={`${noteId}-stick`}>
            <h3 id={`${noteId}-stick`}>Joystick</h3>
            <ul>
              {[stickNext, stickPrev].map((s) => (
                <li key={s.id} data-row={s.id}>
                  <kbd>{s.keyLabel}</kbd>
                  {s.label}
                </li>
              ))}
            </ul>
          </section>

          <div className="kz-switch">
            <input
              type="checkbox"
              role="switch"
              id={switchId}
              checked={enabled}
              onChange={(e) => setShortcutsEnabled(e.target.checked)}
            />
            <label htmlFor={switchId}>Kürzel auf der Tastatur</label>
          </div>

          <p className={isPlaceholder(kuerzelNote) ? "kz-note ph" : "kz-note"}>
            {kuerzelNote}
          </p>
          <Link className="kz-case" href="/projekte/micro-pad">
            Case Study micro-pad
          </Link>
        </div>
      </div>
      <p className="sr-only" role="status">
        {said}
      </p>
    </FloatingWindow>
  );
}
