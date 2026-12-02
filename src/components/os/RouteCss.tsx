"use client";

import dynamic from "next/dynamic";

/**
 * Stylesheets that only some routes need (HOME-133), each in a chunk of its own instead
 * of the global stylesheet of every page. A component that needs one renders it, so the
 * CSS comes with the component:
 *
 * - Server-rendered, the stylesheet link is in the page's <head> before the content.
 * - On a client navigation, the route waits for the chunk, CSS included, before it
 *   shows: no flash of unstyled content.
 * - A prefetch only fetches this small loader. Imported in the route instead, the
 *   stylesheet would be preloaded with every prefetched link and sit unused on the
 *   start page (Chromium's unused preload warning, HOME-69).
 *
 * The chunks come after the global stylesheet in the cascade, so a shell's rule for a
 * route's class lives in the route's stylesheet, after the base rule it overrides.
 */
export const BlogCss = dynamic(() => import("./route-css/blog"));
/** Case studies, Impressum and Datenschutz, the time machine and demo pages, /hallo. */
export const PagesCss = dynamic(() => import("./route-css/pages"));
/** The micro-pad's keymap in its case study. */
export const KeymapCss = dynamic(() => import("./route-css/belegung"));
