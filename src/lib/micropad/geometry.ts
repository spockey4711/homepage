// Geometry of the micro-pad drawing: positions from the firmware's keyboard.json (key
// units, x to the right, y towards the visitor) and a fixed oblique projection that
// tilts the pad like the case study render. Pure, so the layout is unit tested.

import type { Callout, ControlId } from "@/content/micropad";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Key caps in key units: rows A to D, the 2u GO key in the front row. */
export const KEY_RECTS: Partial<Record<ControlId, Rect>> = {
  a1: { x: 3.5, y: 0, w: 1, h: 1 },
  a2: { x: 4.5, y: 0, w: 1, h: 1 },
  a3: { x: 5.5, y: 0, w: 1, h: 1 },
  b1: { x: 3.5, y: 1, w: 1, h: 1 },
  b2: { x: 4.5, y: 1, w: 1, h: 1 },
  b3: { x: 5.5, y: 1, w: 1, h: 1 },
  b4: { x: 6.5, y: 1, w: 1, h: 1 },
  c1: { x: 3.5, y: 2, w: 1, h: 1 },
  c2: { x: 4.5, y: 2, w: 1, h: 1 },
  c3: { x: 5.5, y: 2, w: 1, h: 1 },
  c4: { x: 6.5, y: 2, w: 1, h: 1 },
  lyr: { x: 3.5, y: 3, w: 1, h: 1 },
  go: { x: 4.5, y: 3, w: 2, h: 1 },
  d4: { x: 6.5, y: 3, w: 1, h: 1 },
};

/** The encoder in the back row's fourth column. */
export const DIAL = { x: 7, y: 0.5, r: 0.42 };
/** The five-way joystick top left; all its directions point at its cap. */
export const STICK = { x: 1.75, y: 0.85, r: 0.34 };
/** The touch strip below the joystick. */
export const TOUCH: Rect = { x: 1.47, y: 2.05, w: 0.56, h: 1.9 };
/** The top plate around everything. */
export const OUTLINE: Rect = { x: 0.75, y: -0.42, w: 7.12, h: 4.84 };
export const OUTLINE_R = 0.42;

/** Where a control sits (its centre), in key units. */
export function controlCenter(id: ControlId): { x: number; y: number } {
  const r = KEY_RECTS[id];
  if (r) return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  if (id === "dial") return { x: DIAL.x, y: DIAL.y };
  if (id === "touch")
    return { x: TOUCH.x + TOUCH.w / 2, y: TOUCH.y + TOUCH.h / 2 };
  return { x: STICK.x, y: STICK.y };
}

/** Projection: turn by ANGLE, foreshorten depth by TILT, lift by z (px). */
const ANGLE = (-17 * Math.PI) / 180;
const TILT = 0.5;
const CX = OUTLINE.x + OUTLINE.w / 2;
const CY = OUTLINE.y + OUTLINE.h / 2;

export interface Projection {
  /** Pixels per key unit. */
  scale: number;
}

export function project(
  p: Projection,
  x: number,
  y: number,
  z = 0,
): { x: number; y: number } {
  const dx = x - CX;
  const dy = y - CY;
  const rx = dx * Math.cos(ANGLE) - dy * Math.sin(ANGLE);
  const ry = dx * Math.sin(ANGLE) + dy * Math.cos(ANGLE);
  return { x: rx * p.scale, y: ry * p.scale * TILT - z };
}

/** A rectangle of the pad as a projected polygon, with rounded corners. */
export function rectPath(
  p: Projection,
  r: Rect,
  z = 0,
  radius = 0,
  inset = 0,
): string {
  const x0 = r.x + inset;
  const y0 = r.y + inset;
  const x1 = r.x + r.w - inset;
  const y1 = r.y + r.h - inset;
  const rr = Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2);
  const pts: [number, number][] = [];
  const arc = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 4; i++) {
      const t = ((from + (i * 90) / 4) * Math.PI) / 180;
      pts.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
    }
  };
  if (rr > 0) {
    arc(x1 - rr, y0 + rr, 270);
    arc(x1 - rr, y1 - rr, 0);
    arc(x0 + rr, y1 - rr, 90);
    arc(x0 + rr, y0 + rr, 180);
  } else {
    pts.push([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  }
  return (
    pts
      .map(([x, y], i) => {
        const q = project(p, x, y, z);
        return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      })
      .join("") + "Z"
  );
}

/** A circle of the pad as a projected ellipse path. */
export function circlePath(
  p: Projection,
  cx: number,
  cy: number,
  r: number,
  z = 0,
): string {
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const q = project(p, cx + r * Math.cos(t), cy + r * Math.sin(t), z);
    pts.push(`${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
  }
  return pts.join("") + "Z";
}

/** Centre of a callout's targets. */
export function calloutCenter(c: Callout): { x: number; y: number } {
  const pts = c.targets.map(controlCenter);
  return {
    x: pts.reduce((s, q) => s + q.x, 0) / pts.length,
    y: pts.reduce((s, q) => s + q.y, 0) / pts.length,
  };
}

export interface Arranged {
  callout: Callout;
  side: "left" | "right";
  /** 1-based, in reading order: left column top down, then the right one. */
  n: number;
}

/**
 * Splits the callouts into a left and a right column by where their keys appear on
 * screen, each column top down, so the leader lines barely cross.
 */
export function arrangeCallouts(callouts: readonly Callout[]): Arranged[] {
  const p = { scale: 1 };
  const placed = callouts.map((callout) => {
    const c = calloutCenter(callout);
    return { callout, at: project(p, c.x, c.y) };
  });
  const byX = [...placed].sort((a, b) => a.at.x - b.at.x);
  const half = Math.ceil(byX.length / 2);
  const left = byX.slice(0, half).sort((a, b) => a.at.y - b.at.y);
  const right = byX.slice(half).sort((a, b) => a.at.y - b.at.y);
  return [
    ...left.map((x, i) => ({
      callout: x.callout,
      side: "left" as const,
      n: i + 1,
    })),
    ...right.map((x, i) => ({
      callout: x.callout,
      side: "right" as const,
      n: left.length + i + 1,
    })),
  ];
}

/** Height of each plate in the stack (px): layers hover above the pad. */
export function plateZ(
  index: number,
  active: number,
  { first = 70, gap = 28, spread = 44 } = {},
): number {
  return first + index * gap + (index > active ? spread : 0);
}
