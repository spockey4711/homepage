/**
 * The key that moves focus to the next link. Safari skips links on Tab unless "Press Tab
 * to highlight each item" is on; Option-Tab reaches them either way, as in Playwright's
 * WebKit. Buttons and fields take plain Tab in every browser.
 */
export function nextLinkKey(browserName: string): string {
  return browserName === "webkit" ? "Alt+Tab" : "Tab";
}
