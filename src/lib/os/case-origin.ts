// Where a mobile case study opens from and closes to (docs/MOBIL-FEINPLANUNG.md, 5).
// The open animation is pure CSS: it clips the full-screen window from the card's
// rectangle, given as `--cs-from` on <html> (an inset() argument) while `data-cs-from`
// is set. Without it the window rises from below.

const ATTR = "data-cs-from";
/** Set while Back or Forward restores a case study: no animation, the system animates. */
export const INSTANT_ATTR = "data-cs-instant";

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** inset() of a rectangle in the viewport, clamped to the viewport. */
export function insetOf(r: DOMRect, width: number, height: number): string {
  const px = (v: number) => `${Math.round(Math.max(0, v))}px`;
  return [r.top, width - r.right, height - r.bottom, r.left].map(px).join(" ");
}

function isVisible(r: DOMRect): boolean {
  return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
}

export function setCaseOrigin(source: Element | null): void {
  const root = document.documentElement;
  const r = source?.getBoundingClientRect();
  if (!r || !isVisible(r) || reducedMotion()) {
    clearCaseOrigin();
    return;
  }
  root.style.setProperty(
    "--cs-from",
    insetOf(r, window.innerWidth, window.innerHeight),
  );
  root.setAttribute(ATTR, "");
}

export function clearCaseOrigin(): void {
  const root = document.documentElement;
  root.removeAttribute(ATTR);
  root.style.removeProperty("--cs-from");
}

/**
 * Closes the full-screen window back into the card it came from (320 ms), or fades it
 * out when the card is not on screen; then `done` navigates back.
 */
export function closeToCard(
  win: HTMLElement | null,
  card: Element | null,
  done: () => void,
): void {
  if (!win || reducedMotion() || typeof win.animate !== "function") {
    done();
    return;
  }
  const r = card?.getBoundingClientRect();
  const to =
    r && isVisible(r)
      ? {
          clipPath: `inset(${insetOf(r, window.innerWidth, window.innerHeight)} round 22px)`,
          opacity: 0.4,
        }
      : { clipPath: "inset(0px round 0px)", opacity: 0 };
  const animation = win.animate(
    [{ clipPath: "inset(0px round 0px)", opacity: 1 }, to],
    {
      duration: r && isVisible(r) ? 320 : 200,
      easing: "cubic-bezier(0.6, 0, 0.2, 1)",
      fill: "forwards",
    },
  );
  animation.onfinish = done;
}
