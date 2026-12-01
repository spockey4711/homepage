"use client";

import { useLayoutEffect } from "react";

import { SYSTEM_PREFS, syncSystemPrefs } from "@/lib/a11y/settings";

/**
 * Sets what the <head> scripts set, when they never ran. That happens when Next.js
 * renders the whole document in the browser: with Cache Components, notFound() in a
 * dynamic route (/projekte/fuleivo) serves an error shell, and scripts React inserts
 * on the client do not execute. Without this the 404 there would have no ywOS pill
 * (CSS hides it without `data-js`) and would ignore reduced motion. The day phase is
 * kept by the OS context anyway. A layout effect, so the controls CSS hides without
 * `data-js` (docs/adr/0010) are there in the first paint.
 */
export function HeadScriptFallback() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute("data-js")) return;
    root.setAttribute("data-js", "");
    syncSystemPrefs(SYSTEM_PREFS, []);
  }, []);
  return null;
}
