"use client";

import { useEffect } from "react";

/** Clay things give a little when pressed: icons and sport chips squish on click. */
export function Squish() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const t = e.target instanceof Element ? e.target : null;
      const icon = t?.closest(".icon")?.querySelector<HTMLElement>(".ico");
      const el = icon ?? t?.closest<HTMLElement>(".clay-chip");
      if (!el) return;
      el.classList.remove("squish");
      void el.offsetWidth;
      el.classList.add("squish");
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
