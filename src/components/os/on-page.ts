/**
 * The element with this id on the page the visitor sees, or null. With Cache
 * Components the router keeps the previous route in the DOM, hidden by React's
 * <Activity> (docs/adr/0006): on a case page, `getElementById("arbeit")` still
 * finds the hidden desktop. A hidden element has no boxes.
 */
export function byIdOnPage(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  return el && el.getClientRects().length > 0 ? el : null;
}
