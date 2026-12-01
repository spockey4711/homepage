/**
 * The heading that names a window (its aria-labelledby target): where focus lands when
 * the window opens. Usually the bar's title; a case study names itself in its body.
 */
export function windowName(win: Element): HTMLElement | null {
  const id = win.getAttribute("aria-labelledby");
  return (
    (id ? document.getElementById(id) : null) ??
    win.querySelector<HTMLElement>(".win-title")
  );
}
