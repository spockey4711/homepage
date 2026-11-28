"use client";

/**
 * "Zum Inhalt springen". With Cache Components the router keeps the previous
 * page in the DOM, hidden by React's <Activity> (docs/adr/0006), so there can
 * be two `<main id="main">`. The plain fragment link works before hydration,
 * where there is only one; afterwards a click goes to the visible one.
 */
export function SkipLink() {
  return (
    <a
      className="skip"
      href="#main"
      onClick={(e) => {
        const main = Array.from(document.querySelectorAll("main")).find(
          (el) => el.getClientRects().length > 0,
        );
        if (!main) return;
        e.preventDefault();
        if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
        main.focus({ preventScroll: true });
        main.scrollIntoView();
      }}
    >
      Zum Inhalt springen
    </a>
  );
}
