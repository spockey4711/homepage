"use client";

import { useEffect } from "react";

/** Mobile only: the desktops stack as sheets that stick under the menu bar. */
export function SheetStack() {
  useEffect(() => {
    const sheets = Array.from(
      document.querySelectorAll<HTMLElement>(".space:not(.space-start)"),
    );
    if (sheets.length === 0) return;
    function fit() {
      const vh = window.innerHeight;
      const bar =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--bar-h",
          ),
        ) || 44;
      sheets.forEach((s, i) =>
        s.style.setProperty(
          "--stick",
          `${Math.min(bar + i * 6, vh - s.offsetHeight)}px`,
        ),
      );
    }
    const ro = new ResizeObserver(fit);
    sheets.forEach((s) => ro.observe(s));
    window.addEventListener("resize", fit);
    fit();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      sheets.forEach((s) => s.style.removeProperty("--stick"));
    };
  }, []);
  return null;
}
