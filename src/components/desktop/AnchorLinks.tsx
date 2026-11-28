"use client";

import { useEffect } from "react";

import { useDockActivate } from "@/components/os/use-dock";
import { DOCK_GROUPS, type DockGroup } from "@/lib/os/windows";

/** In-page links like "Arbeit ansehen" behave like the dock: raise and scroll to the window. */
export function AnchorLinks() {
  const activate = useDockActivate();
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const a =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>('a[href^="#"]')
          : null;
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      const target = document.getElementById(id);
      const group = target?.dataset.group;
      if (
        !target ||
        !group ||
        !(DOCK_GROUPS as readonly string[]).includes(group)
      )
        return;
      if (activate(group as DockGroup, id, e.detail === 0)) e.preventDefault();
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [activate]);
  return null;
}
