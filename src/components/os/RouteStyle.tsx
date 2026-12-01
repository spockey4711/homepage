"use client";

import { SHELL_MEDIA } from "@/shells/config";

/**
 * Global CSS that holds only while the route rendering it is on screen, e.g. "no
 * ywOS pill while a case study is open". With Cache Components the router keeps
 * the previous route in the DOM, hidden by React's <Activity>, so a global
 * `:root:has(.case-page)` rule would keep matching after the visitor has left
 * (docs/adr/0006). The <style> is server-rendered, so it applies before
 * hydration; when Activity hides the route, the ref cleanup switches it off,
 * as the Next docs recommend (guides/preserving-ui-state, "Global styles").
 */
export function RouteStyle({
  css,
  shell,
}: {
  css: string;
  /** Limits the rules to one shell's media query. */
  shell?: keyof typeof SHELL_MEDIA;
}) {
  const text = shell ? `@media ${SHELL_MEDIA[shell]} { ${css} }` : css;
  return (
    <style
      ref={(style) => {
        if (!style) return;
        style.media = "";
        return () => {
          style.media = "not all";
        };
      }}
    >
      {text}
    </style>
  );
}

/**
 * An invisible touch area of at least 44 x 44 on ::after of `selector`, on the phone
 * only (docs/QUALITAET.md, U2). For controls outside the start page, so their rule
 * ships with them; the start page's own are in src/shells/mobile/shell.css.
 */
export function TouchArea({ selector }: { selector: string }) {
  return (
    <RouteStyle
      shell="mobile"
      css={`
        :is(${selector}) {
          position: relative;
        }
        :is(${selector})::after {
          content: "";
          position: absolute;
          inset: min(0px, 50% - 22px);
        }
      `}
    />
  );
}

/** The back pill of a case study or page takes the place of the ywOS pill on mobile. */
export function HidePill() {
  return <RouteStyle shell="mobile" css=".pill-nav { display: none; }" />;
}
