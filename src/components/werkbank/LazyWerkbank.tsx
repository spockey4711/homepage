"use client";

import dynamic from "next/dynamic";

/**
 * The Werkbank window, split into a chunk of its own: it opens only on a click, so its
 * code (the bench and its drawn objects) stays out of the start page's JavaScript
 * (docs/QUALITAET.md, Performance-Budgets). Loaded the moment it is opened.
 */
export const LazyWerkbank = dynamic(() =>
  import("./Werkbank").then((m) => m.Werkbank),
);
