import type { CSSProperties } from "react";

import { type PadLayer } from "@/content/micropad";
import {
  DIAL,
  KEY_RECTS,
  OUTLINE,
  OUTLINE_R,
  STICK,
  TOUCH,
  calloutCenter,
  circlePath,
  controlCenter,
  plateZ,
  project,
  rectPath,
  type Arranged,
  type Projection,
} from "@/lib/micropad/geometry";
import { codeKind, resolveCode } from "@/lib/micropad/keycodes";

const P: Projection = { scale: 44 };
/** Height of the key caps and the knob on the pad itself (px). */
const CAP_Z = 7;

const rgb = (c: readonly number[], a = 1) => `rgb(${c.join(" ")} / ${a})`;

const KEY_IDS = Object.keys(KEY_RECTS) as (keyof typeof KEY_RECTS)[];

/** Bounds of the drawing: the pad at the bottom, the top layer spread up. */
function viewBox(layerCount: number): string {
  const top = plateZ(layerCount - 1, -1);
  const corners = [
    [OUTLINE.x, OUTLINE.y],
    [OUTLINE.x + OUTLINE.w, OUTLINE.y],
    [OUTLINE.x, OUTLINE.y + OUTLINE.h],
    [OUTLINE.x + OUTLINE.w, OUTLINE.y + OUTLINE.h],
  ] as const;
  const xs = corners.map(([x, y]) => project(P, x, y).x);
  const ys = corners.flatMap(([x, y]) => [
    project(P, x, y, top).y,
    project(P, x, y, -20).y,
  ]);
  const pad = 14;
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad - 12;
  const w = Math.max(...xs) - x0 + pad;
  const h = Math.max(...ys) - y0 + pad + 16;
  return `${x0.toFixed(0)} ${y0.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`;
}

/** The physical pad: acrylic base, black plate, caps, knob and joystick. */
function Pad({ glow }: { glow: readonly number[] }) {
  const capFill = (id: string) =>
    id === "go"
      ? "var(--pad-pink)"
      : id.startsWith("a")
        ? "var(--pad-cream)"
        : "var(--pad-black)";
  const center = project(
    P,
    OUTLINE.x + OUTLINE.w / 2,
    OUTLINE.y + OUTLINE.h / 2,
  );
  return (
    <g className="bl-pad">
      {/* Underglow: the translucent base lights up in the active layer's colour. */}
      <ellipse
        className="bl-glow"
        cx={center.x}
        cy={center.y + 22}
        rx={OUTLINE.w * P.scale * 0.55}
        ry={OUTLINE.h * P.scale * 0.32}
        style={{ fill: rgb(glow, 0.5) } as CSSProperties}
      />
      <path d={rectPath(P, OUTLINE, -16, OUTLINE_R)} className="bl-acrylic" />
      <path d={rectPath(P, OUTLINE, -9, OUTLINE_R)} className="bl-side" />
      <path d={rectPath(P, OUTLINE, 0, OUTLINE_R)} className="bl-plate-top" />
      <path d={rectPath(P, TOUCH, 0, TOUCH.w / 2)} className="bl-touch" />
      <path
        d={circlePath(P, STICK.x, STICK.y, STICK.r + 0.08)}
        className="bl-socket"
      />
      <path
        d={circlePath(P, STICK.x, STICK.y, STICK.r - 0.04, 9)}
        className="bl-stick"
      />
      <path d={circlePath(P, DIAL.x, DIAL.y, DIAL.r)} className="bl-knurl" />
      <path
        d={circlePath(P, DIAL.x, DIAL.y, DIAL.r, 12)}
        className="bl-knurl"
      />
      <path
        d={circlePath(P, DIAL.x, DIAL.y, DIAL.r * 0.82, 13)}
        className="bl-knob"
      />
      {KEY_IDS.map((id) => {
        const r = KEY_RECTS[id]!;
        return (
          <g key={id} style={{ "--cap": capFill(id) } as CSSProperties}>
            <path d={rectPath(P, r, 0, 0.12, 0.06)} className="bl-skirt" />
            <path d={rectPath(P, r, CAP_Z, 0.1, 0.15)} className="bl-cap" />
          </g>
        );
      })}
    </g>
  );
}

/** One layer as a translucent plate hovering above the pad. */
function Plate({
  layer,
  all,
  index,
  active,
  arranged,
  onPick,
}: {
  layer: PadLayer;
  all: readonly PadLayer[];
  index: number;
  active: number;
  arranged: readonly Arranged[] | null;
  onPick(): void;
}) {
  const z = plateZ(index, active);
  const isActive = index === active;
  const keyClass = (
    id: keyof typeof KEY_RECTS | "dial" | "touch" | "jPush",
  ) => {
    const own =
      id === "jPush"
        ? layer.keymap.jPush
        : layer.keymap[id as keyof PadLayer["keymap"]];
    const kind = codeKind(own);
    if (kind === "inherit") return "bl-k is-inherit";
    if (kind === "off") return "bl-k is-off";
    const resolved = codeKind(resolveCode(all, layer, id));
    return resolved === "host" ? "bl-k is-host" : "bl-k is-native";
  };
  return (
    <g
      className={isActive ? "bl-layer is-active" : "bl-layer"}
      data-layer={layer.id}
      style={
        {
          "--lc": rgb(layer.rgb),
          "--lc-soft": rgb(layer.rgb, isActive ? 0.24 : 0.1),
          transform: `translateY(${-z}px)`,
        } as CSSProperties
      }
      onClick={onPick}
    >
      <path d={rectPath(P, OUTLINE, 0, OUTLINE_R)} className="bl-glass" />
      <path
        d={rectPath(P, TOUCH, 0, TOUCH.w / 2)}
        className={keyClass("touch")}
      />
      <path
        d={circlePath(P, STICK.x, STICK.y, STICK.r)}
        className={keyClass("jPush")}
      />
      <path
        d={circlePath(P, DIAL.x, DIAL.y, DIAL.r)}
        className={keyClass("dial")}
      />
      {KEY_IDS.map((id) => (
        <path
          key={id}
          d={rectPath(P, KEY_RECTS[id]!, 0, 0.1, 0.08)}
          className={keyClass(id)}
        />
      ))}
      {isActive && arranged
        ? arranged.map(({ callout, n }) => {
            const c = calloutCenter(callout);
            const at = project(P, c.x, c.y);
            return (
              <g key={callout.id}>
                {callout.targets.map((t) => {
                  const q = controlCenter(t);
                  const b = project(P, q.x, q.y);
                  return (
                    <circle
                      key={t}
                      className="bl-anchor"
                      data-badge={n}
                      cx={b.x}
                      cy={b.y}
                      r={1}
                    />
                  );
                })}
                <circle
                  className="bl-anchor"
                  data-anchor={callout.id}
                  cx={at.x}
                  cy={at.y}
                  r={1}
                />
              </g>
            );
          })
        : null}
    </g>
  );
}

/** Plates bottom up, the active one drawn last: it comes forward over the others. */
function order(n: number, active: number): number[] {
  const rest = Array.from({ length: n }, (_, i) => i).filter(
    (i) => i !== active,
  );
  return [...rest, active];
}

/** The exploded stack: the pad at the bottom, every layer as a plate above it. */
export function PadStack({
  all,
  active,
  arranged,
  onPick,
}: {
  all: readonly PadLayer[];
  active: number;
  arranged: readonly Arranged[];
  onPick(index: number): void;
}) {
  return (
    <svg
      className="bl-svg"
      viewBox={viewBox(all.length)}
      aria-hidden="true"
      focusable="false"
    >
      <Pad glow={all[active]!.rgb} />
      {order(all.length, active).map((i) => (
        <Plate
          key={all[i]!.id}
          layer={all[i]!}
          all={all}
          index={i}
          active={active}
          arranged={i === active ? arranged : null}
          onPick={() => onPick(i)}
        />
      ))}
    </svg>
  );
}
