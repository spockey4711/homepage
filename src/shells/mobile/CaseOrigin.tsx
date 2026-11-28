"use client";

import { useEffect } from "react";

import {
  clearCaseOrigin,
  INSTANT_ATTR,
  setCaseOrigin,
} from "@/lib/os/case-origin";

/**
 * Remembers which card a case study opens from, so it can grow out of it
 * (docs/MOBIL-FEINPLANUNG.md, 5). Links from elsewhere (Wohin, "Nächstes Projekt")
 * clear it: those case studies rise from below. Back and Forward restore a case study
 * without animation, the system (e.g. the iOS edge swipe) animates that itself.
 */
export function CaseOrigin() {
  useEffect(() => {
    let instant = 0;
    function onClick(e: MouseEvent) {
      const target = e.target instanceof Element ? e.target : null;
      const link = target?.closest('a[href^="/projekte/"]');
      if (!link) return;
      setCaseOrigin(link.closest(".win-proj, .f-list li"));
    }
    function onPopState() {
      const root = document.documentElement;
      clearCaseOrigin();
      root.setAttribute(INSTANT_ATTR, "");
      window.clearTimeout(instant);
      instant = window.setTimeout(
        () => root.removeAttribute(INSTANT_ATTR),
        600,
      );
    }
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      window.clearTimeout(instant);
    };
  }, []);
  return null;
}
