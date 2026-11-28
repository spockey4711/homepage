// The name as variable type: letters near the cursor or finger get narrower and bolder.
// Pure maths plus the CSS variable writes, shared by the mouse (desktop) and the finger
// (mobile). Values per frame go into `--wd` and `--wg` on each letter, never into React state.

export interface NameWave {
  /** Distance in px at which a letter is no longer affected. */
  radius: number;
  /** Width axis at rest; must match the `var(--wd, ...)` fallback in the CSS. */
  restWidth: number;
}

/** Desktop: base.css rests at "wdth" 90. */
export const MOUSE_WAVE: NameWave = { radius: 220, restWidth: 90 };

/** Phone: mobile/shell.css rests at "wdth" 86, the name is smaller, so the reach is too. */
export const TOUCH_WAVE: NameWave = { radius: 160, restWidth: 86 };

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Width and weight axes of one letter for a pointer at `p`, as CSS variable strings. */
export function letterAxes(
  p: Point,
  box: Box,
  wave: NameWave,
): { wd: string; wg: string } {
  const d = Math.hypot(
    p.x - (box.left + box.width / 2),
    p.y - (box.top + box.height / 2),
  );
  const k = Math.max(0, 1 - d / wave.radius);
  return {
    wd: (wave.restWidth - 15 * k).toFixed(1),
    wg: String(Math.round(700 + 100 * k)),
  };
}

export function applyWave(
  letters: readonly HTMLElement[],
  p: Point,
  wave: NameWave,
): void {
  for (const s of letters) {
    const { wd, wg } = letterAxes(p, s.getBoundingClientRect(), wave);
    s.style.setProperty("--wd", wd);
    s.style.setProperty("--wg", wg);
  }
}

/** Back to rest; the CSS transition on `.ch` eases the letters home. */
export function clearWave(letters: readonly HTMLElement[]): void {
  for (const s of letters) {
    s.style.removeProperty("--wd");
    s.style.removeProperty("--wg");
  }
}
