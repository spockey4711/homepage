/**
 * Where focus came from when a window or dialog opens, so it can go back there on close.
 *
 * Reading `document.activeElement` while the window mounts is not enough: a sheet can
 * hide its opener (the mobile pill), and once anything forces a layout in that commit,
 * Chrome blurs the hidden element and focus sits on <body>. So the last element that
 * received focus is recorded as it happens, independent of render and layout timing.
 */

let last: HTMLElement | null = null;

function onFocusIn(e: FocusEvent) {
  if (e.target instanceof HTMLElement) last = e.target;
}

/**
 * A press starts a new interaction: what was focused before is no longer the origin,
 * unless the press is on that element itself (focus does not move again then). Safari
 * does not focus a tapped button or link, so there the origin stays unknown.
 */
function onPointerDown(e: PointerEvent) {
  const active = document.activeElement;
  last =
    active instanceof HTMLElement &&
    active !== document.body &&
    e.target instanceof Node &&
    active.contains(e.target)
      ? active
      : null;
}

/** Starts recording; returns the cleanup. Mounted once by the OS provider. */
export function trackFocusOrigin(): () => void {
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  return () => {
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    last = null;
  };
}

/** The element focus came from, or null when it is unknown. */
export function focusOrigin(): HTMLElement | null {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) return active;
  return last?.isConnected ? last : null;
}
