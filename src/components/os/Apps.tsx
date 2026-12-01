"use client";

import { useEffect, useState } from "react";

import type { AppSlots } from "./AppWindows";
import { useShell } from "./os-context";

type Windows = typeof import("./AppWindows");

/**
 * Runs `run` once the page has loaded and the browser is idle. Safari has no
 * requestIdleCallback; a short timeout after the load event stands in for it.
 */
function afterLoadWhenIdle(run: () => void): () => void {
  let idle: number | undefined;
  let timer: number | undefined;
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") {
      idle = window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      timer = window.setTimeout(run, 200);
    }
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    window.clearTimeout(timer);
  };
}

/**
 * The floating app windows (trash, time machine, system info, workbench, ...). They
 * open only on a click, so their code is a chunk of its own, off the start page's
 * critical path (HOME-123): fetched once the page has loaded and the browser is idle,
 * so the first window still opens at once, or right away when an app opens earlier.
 */
export function Apps(slots: AppSlots) {
  const { openApps } = useShell();
  const [windows, setWindows] = useState<Windows | null>(null);
  const wanted = openApps.length > 0;

  useEffect(() => {
    if (windows) return;
    let live = true;
    const load = () => {
      void import("./AppWindows").then((m) => {
        if (live) setWindows(m);
      });
    };
    if (wanted) {
      load();
      return () => {
        live = false;
      };
    }
    const cancel = afterLoadWhenIdle(load);
    return () => {
      live = false;
      cancel();
    };
  }, [wanted, windows]);

  return windows ? <windows.AppWindows {...slots} /> : null;
}
