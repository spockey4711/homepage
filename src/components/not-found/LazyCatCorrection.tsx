"use client";

import dynamic from "next/dynamic";

/**
 * The cat of the 404, split into a chunk of its own. The root not-found sits in the
 * layout's error boundary, so a direct import would put her code into the JavaScript
 * of every page (4 KB gzip, HOME-80). The server still renders her; the browser loads
 * the chunk only on a 404.
 */
export const LazyCatCorrection = dynamic(() =>
  import("./CatCorrection").then((m) => m.CatCorrection),
);
