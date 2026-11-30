"use client";

import { useEffect, useRef, useState } from "react";

import { shortcuts } from "@/content/kuerzel";
import { isTypingTarget, matchShortcut } from "@/lib/os/kuerzel";

import { shortcutsEnabled } from "./kuerzel-store";
import { useRunShortcut } from "./use-run-shortcut";

/** Keys never act while the visitor types, or while a modal dialog has the page. */
function blocked(e: KeyboardEvent): boolean {
  const target = e.target;
  if (target instanceof HTMLElement) {
    if (
      isTypingTarget({
        tagName: target.tagName,
        type: target instanceof HTMLInputElement ? target.type : undefined,
        isContentEditable: target.isContentEditable,
      })
    )
      return true;
  }
  return document.querySelector("dialog:modal") !== null;
}

/**
 * Desktop only (a Behavior of the desktop shell): the keyboard shortcuts of
 * src/content/kuerzel.ts on any keyboard, plus a live region for what they changed.
 */
export function KuerzelKeys() {
  const run = useRunShortcut();
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);
  const [said, setSaid] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || !shortcutsEnabled() || blocked(e)) return;
      const hit = matchShortcut(shortcuts, e);
      if (!hit) return;
      e.preventDefault();
      const message = runRef.current(hit);
      if (message) setSaid(message);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <p className="sr-only" role="status" data-testid="kuerzel-status">
      {said}
    </p>
  );
}
