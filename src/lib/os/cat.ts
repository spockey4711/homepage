// Where the cat may sit (docs/MOBIL-FEINPLANUNG.md, section 6). Pure, so the rules are
// unit tested without a layout: only fully visible places, never under the chrome (menu
// bar and dock on the desktop, ywOS pill on the phone) or the safe area, never too narrow.
// The cat never scrolls the page to reach a place.

export interface PerchRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export interface PerchCandidate {
  /** The window id the cat sits on (`data-win`). */
  id: string;
  rect: PerchRect;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PerchViewport {
  width: number;
  height: number;
  /** Bands along the edges that cover the page: safe area, menu bar, dock. */
  insets: Insets;
  /** Floating chrome a place must not touch, like the ywOS pill. */
  obstacles: readonly PerchRect[];
  /** Narrowest place the cat fits on (`catPerchMinWidth`). */
  minWidth: number;
}

function overlaps(a: PerchRect, b: PerchRect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

/** Fully inside the free part of the viewport and clear of every obstacle. */
export function isPerchVisible(rect: PerchRect, viewport: PerchViewport) {
  const { insets } = viewport;
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.top > insets.top &&
    rect.bottom < viewport.height - insets.bottom &&
    rect.left >= insets.left &&
    rect.right <= viewport.width - insets.right &&
    !viewport.obstacles.some((o) => overlaps(rect, o))
  );
}

function fits(c: PerchCandidate, viewport: PerchViewport) {
  return c.rect.width > viewport.minWidth && isPerchVisible(c.rect, viewport);
}

/**
 * Where the cat jumps when tapped: a random fitting place other than `current`.
 * null means there is none; the cat then only says "miau" and stays.
 * `rng` returns a number in [0, 1), like Math.random.
 */
export function pickPerch(
  candidates: readonly PerchCandidate[],
  viewport: PerchViewport,
  current: string,
  rng: () => number,
): string | null {
  const free = candidates.filter((c) => c.id !== current && fits(c, viewport));
  if (free.length === 0) return null;
  const i = Math.min(free.length - 1, Math.floor(rng() * free.length));
  return free[i]!.id;
}

/**
 * Where the cat should be on mount: if its place is not visible (not rendered, scrolled
 * away, under the chrome), the first fitting place in document order; otherwise where it
 * is. Its own place only has to be visible, so a deliberately small perch keeps it.
 */
export function settlePerch(
  candidates: readonly PerchCandidate[],
  viewport: PerchViewport,
  current: string,
): string {
  const own = candidates.find((c) => c.id === current);
  if (own && isPerchVisible(own.rect, viewport)) return current;
  return candidates.find((c) => fits(c, viewport))?.id ?? current;
}
