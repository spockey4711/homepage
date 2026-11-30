"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

import { FloatingWindow } from "@/components/os/FloatingWindow";
import {
  belegungNote,
  CONTROL_NAME,
  layers,
  type ControlId,
} from "@/content/micropad";
import { isPlaceholder } from "@/lib/content/placeholder";
import { arrangeCallouts } from "@/lib/micropad/geometry";
import { inheritedKeys, lineCode, offKeys } from "@/lib/micropad/keycodes";

import { PadStack } from "./PadStack";

const JOYSTICK: readonly ControlId[] = [
  "jUp",
  "jLeft",
  "jPush",
  "jRight",
  "jDown",
];

/** "A1, A2, Joystick" for a list of keys; five joystick inputs read as one. */
function keyList(ids: readonly ControlId[]): string {
  const all = JOYSTICK.every((j) => ids.includes(j));
  const names = ids
    .filter((id) => !(all && JOYSTICK.includes(id)))
    .map((id) => CONTROL_NAME[id]);
  return (all ? ["Joystick", ...names] : names).join(", ");
}

interface Line {
  id: string;
  d: string;
  x: number;
  y: number;
}

interface Badge {
  key: string;
  n: string;
  x: number;
  y: number;
}

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * "Tastenbelegung": the micro-pad's real keymap (src/content/micropad.ts) as an
 * exploded stack, one translucent plate per firmware layer above the pad. The chosen
 * layer comes forward; numbered callouts around it, tied to its keys by leader lines,
 * say what each key does on the Mac. Tabs switch layers (arrow keys), so does a click
 * on a plate. On the phone the callouts form one list below the stack.
 */
export function BelegungWindow({
  onClose,
  leaving,
}: {
  onClose(): void;
  leaving: boolean;
}) {
  const [active, setActive] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [moving, setMoving] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const layer = layers[active]!;
  const arranged = useMemo(() => arrangeCallouts(layer.callouts), [layer]);
  const leftCount = arranged.filter((a) => a.side === "left").length;
  const inherited = inheritedKeys(layer);
  const off = offKeys(layer);

  // Leader lines from each callout's dot to its keys, measured in the stage's box.
  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const box = stage.getBoundingClientRect();
    const next: Line[] = [];
    for (const item of stage.querySelectorAll<HTMLElement>("[data-callout]")) {
      const id = item.dataset.callout!;
      const dot = item.querySelector(".bl-dot");
      const anchor = stage.querySelector(`[data-anchor="${id}"]`);
      if (!dot || !anchor || dot.getClientRects().length === 0) continue;
      const a = dot.getBoundingClientRect();
      const b = anchor.getBoundingClientRect();
      const x1 = a.left + a.width / 2 - box.left;
      const y1 = a.top + a.height / 2 - box.top;
      const x2 = b.left + b.width / 2 - box.left;
      const y2 = b.top + b.height / 2 - box.top;
      const elbow = x1 + (x2 > x1 ? 18 : -18);
      next.push({
        id,
        d: `M${x1.toFixed(1)} ${y1.toFixed(1)}H${elbow.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`,
        x: x2,
        y: y2,
      });
    }
    setLines(next);
    // Numbers on the keys: drawn here, above the lines, so no line ever crosses one.
    setBadges(
      Array.from(
        stage.querySelectorAll<SVGElement>("[data-badge]"),
        (el, i) => {
          const r = el.getBoundingClientRect();
          return {
            key: String(i),
            n: el.dataset.badge!,
            x: r.left + r.width / 2 - box.left,
            y: r.top + r.height / 2 - box.top,
          };
        },
      ),
    );
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, active]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    // The plates glide into place; the lines follow once they stand.
    function onEnd(e: TransitionEvent) {
      if ((e.target as Element).classList.contains("bl-layer")) {
        setMoving(false);
        measure();
      }
    }
    stage.addEventListener("transitionend", onEnd);
    // The window scales in when it opens, and the fonts may arrive late: measure again.
    const win = stage.closest(".fwin");
    const again = () => measure();
    win?.addEventListener("animationend", again);
    void document.fonts?.ready.then(again);
    return () => {
      ro.disconnect();
      stage.removeEventListener("transitionend", onEnd);
      win?.removeEventListener("animationend", again);
    };
  }, [measure]);

  function pick(i: number, focus = false) {
    if (i === active) return;
    if (!reducedMotion()) {
      setMoving(true);
      // Safety net if no transition ends (hidden tab, interrupted move).
      window.setTimeout(() => {
        setMoving(false);
        measure();
      }, 700);
    }
    setActive(i);
    if (focus) tabRefs.current[i]?.focus();
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    const n = layers.length;
    const to: Record<string, number> = {
      ArrowRight: (active + 1) % n,
      ArrowDown: (active + 1) % n,
      ArrowLeft: (active - 1 + n) % n,
      ArrowUp: (active - 1 + n) % n,
      Home: 0,
      End: n - 1,
    };
    if (e.key in to) {
      e.preventDefault();
      pick(to[e.key]!, true);
    }
  }

  return (
    <FloatingWindow
      id="belegung"
      group={null}
      title="Tastenbelegung"
      meta="micro-pad"
      width={1120}
      className="fwin-belegung"
      bodyClassName="bl"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
      returnFocusTo=".mb-logo, .pill"
    >
      <div className="bl-tabs" role="tablist" aria-label="Layer">
        {layers.map((l, i) => (
          <button
            key={l.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${l.id}`}
            aria-selected={i === active}
            aria-controls={`${base}-panel`}
            tabIndex={i === active ? 0 : -1}
            className="bl-tab"
            style={{ "--lc": `rgb(${l.rgb.join(" ")})` } as CSSProperties}
            onClick={() => pick(i)}
            onKeyDown={onTabKey}
          >
            <span className="bl-swatch" aria-hidden="true" />
            <span className="bl-tab-n" aria-hidden="true">
              {i}
            </span>
            {l.name}
          </button>
        ))}
      </div>

      <div
        className={moving ? "bl-stage is-moving" : "bl-stage"}
        ref={stageRef}
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${layer.id}`}
        style={{ "--lc": `rgb(${layer.rgb.join(" ")})` } as CSSProperties}
      >
        <div className="bl-stack">
          <PadStack
            all={layers}
            active={active}
            arranged={arranged}
            onPick={(i) => pick(i)}
          />
        </div>
        <ol
          className="bl-callouts"
          aria-label={`Belegung im Layer ${layer.name}`}
        >
          {arranged.map(({ callout, side, n }) => (
            <li
              key={`${layer.id}-${callout.id}`}
              className="bl-co"
              data-callout={callout.id}
              data-side={side}
              style={
                {
                  gridRow: side === "left" ? n : n - leftCount,
                } as CSSProperties
              }
            >
              <span className="bl-n" aria-hidden="true">
                {n}
              </span>
              <span className="bl-co-body">
                <span className="bl-co-title">
                  {callout.title}
                  {callout.lines.some(
                    (l) => lineCode(layers, layer, l).kind === "host",
                  ) ? (
                    <span className="bl-host">micropadd</span>
                  ) : null}
                </span>
                {callout.lines.map((line, i) => {
                  const code = lineCode(layers, layer, line);
                  return (
                    <span key={i} className="bl-line">
                      {line.prefix ? (
                        <span className="bl-pre">{line.prefix}: </span>
                      ) : null}
                      {code.chips.map((c) => (
                        <kbd key={c} className="bl-kbd">
                          {c}
                        </kbd>
                      ))}
                      <span className="bl-text">{line.text}</span>
                    </span>
                  );
                })}
              </span>
              <span className="bl-dot" aria-hidden="true" />
            </li>
          ))}
        </ol>
        <svg className="bl-lines" aria-hidden="true" focusable="false">
          {lines.map((l) => (
            <g key={l.id}>
              <path d={l.d} />
              <circle cx={l.x} cy={l.y} r={2.5} />
            </g>
          ))}
          {badges.map((b) => (
            <g key={b.key} className="bl-badge">
              <circle cx={b.x} cy={b.y} r={9} />
              <text x={b.x} y={b.y + 3.6} textAnchor="middle">
                {b.n}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {inherited.length > 0 || off.length > 0 ? (
        <p className="bl-same">
          {inherited.length > 0 ? (
            <span>
              Wie {layers[0]!.name}: {keyList(inherited)}
            </span>
          ) : null}
          {off.length > 0 ? <span>Aus: {keyList(off)}</span> : null}
        </p>
      ) : null}

      <div className="bl-foot">
        <p className="bl-legend">
          <span>
            <kbd className="bl-kbd">⌥1</kbd> Tastenkürzel, sendet das Pad selbst
          </span>
          <span>
            <span className="bl-host">micropadd</span> Aktion des Daemons auf
            dem Mac
          </span>
        </p>
        <p className={isPlaceholder(belegungNote) ? "bl-note ph" : "bl-note"}>
          {belegungNote}
        </p>
        <Link className="bl-case" href="/projekte/micro-pad">
          Case Study micro-pad
        </Link>
      </div>
    </FloatingWindow>
  );
}
