"use client";

import { useEffect } from "react";

import { SYSTEM_PREFS, syncSystemPrefs } from "@/lib/a11y/settings";

/**
 * Sets what the <head> scripts set, when they never ran. That happens when Next.js
 * renders the whole document in the browser: with Cache Components, notFound() in a
 * dynamic route (/projekte/fuleivo) serves an error shell, and scripts React inserts
 * on the client do not execute. Without this the 404 there would have no ywOS pill
 * (CSS hides it without `data-js`) and would ignore reduced motion. The day phase is
 * kept by the OS context anyway.
 */
export function HeadScriptFallback() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute("data-js")) return;
    root.setAttribute("data-js", "");
    syncSystemPrefs(SYSTEM_PREFS, []);
  }, []);
  return null;
}
