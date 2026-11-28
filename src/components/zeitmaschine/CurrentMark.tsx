"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Where the version picker scrolls sideways (narrow screens), brings the current version
 * into view. Only the list scrolls, never the page.
 */
export function CurrentMark() {
  const pathname = usePathname();
  useEffect(() => {
    const list = document.querySelector<HTMLElement>(".zm-paged .zm-marks ol");
    const mark = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !mark || list.scrollWidth <= list.clientWidth) return;
    const left = mark.offsetLeft - (list.clientWidth - mark.offsetWidth) / 2;
    list.scrollLeft = Math.max(0, left);
  }, [pathname]);
  return null;
}
