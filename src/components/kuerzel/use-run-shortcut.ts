"use client";

import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef } from "react";

import { useOsTime, useShell, useWm } from "@/components/os/os-context";
import {
  ping,
  scrollToWindow,
  useDockActivate,
} from "@/components/os/use-dock";
import { dockItems } from "@/config/navigation";
import { demoPage } from "@/content/demos";
import type { Shortcut } from "@/content/kuerzel";
import {
  nextPhaseMode,
  nextWindow,
  stepArea,
  stepMinute,
} from "@/lib/os/kuerzel";
import type { DockGroup } from "@/lib/os/windows";
import { cologneClock } from "@/lib/time/cologne-clock";
import { PHASE_MODE_NAME } from "@/lib/time/phase-mode";
import { useActiveShell } from "@/shells/active-shell";

import { announcePress } from "./kuerzel-store";

/**
 * Runs a shortcut (from the keyboard or a click on the pad picture), lights its key and
 * returns what a screen reader should hear, or "" where focus already tells it.
 */
export function useRunShortcut(): (s: Shortcut) => string {
  const shell = useShell();
  const wm = useWm();
  const time = useOsTime();
  const activeShell = useActiveShell();
  const activate = useDockActivate();
  const router = useRouter();

  // Held "." repeats faster than React renders: count from the last step, not the render.
  const minuteRef = useRef(time.minute);
  useLayoutEffect(() => {
    minuteRef.current = time.minute;
  }, [time.minute]);

  const goArea = useCallback(
    (group: DockGroup) => {
      const item = dockItems.find((d) => d.group === group);
      if (!item) return;
      if (!activate(group, item.anchor, true)) router.push(`/#${item.anchor}`);
    },
    [activate, router],
  );

  return useCallback(
    (s: Shortcut): string => {
      announcePress(s.id);
      const a = s.action;
      switch (a.type) {
        case "area":
          goArea(a.group);
          return "";
        case "area-step":
          goArea(stepArea(shell.currentGroup, a.dir));
          return "";
        case "app":
          if (a.app === "kuerzel" && shell.openApps.includes("kuerzel")) {
            shell.closeApp("kuerzel");
            return "";
          }
          if (a.app === "zimmer" && activeShell !== "desktop") {
            router.push(demoPage("zimmer"));
            return "";
          }
          shell.openApp(a.app);
          return "";
        case "arrange":
          wm.reset();
          return "Fenster angeordnet";
        case "next-window": {
          const id = nextWindow(wm.stateRef.current);
          const el = id ? wm.element(id) : null;
          if (!id || !el) return "";
          wm.front(id);
          if (!el.classList.contains("fwin")) scrollToWindow(el);
          ping(el);
          el.querySelector<HTMLElement>(".fwin .win-title, .shade")?.focus({
            preventScroll: true,
          });
          return "";
        }
        case "time-step": {
          const from = minuteRef.current;
          if (from === null) return "";
          const to = stepMinute(from, a.minutes);
          minuteRef.current = to;
          time.setOverride(to);
          return `Köln ${cologneClock.hhmm(to)}`;
        }
        case "time-real":
          time.setOverride(null);
          return "Echte Zeit";
        case "time-mode": {
          if (time.zeitLocked) return "Die Adresse legt die Uhrzeit fest";
          const mode = nextPhaseMode(time.mode);
          time.setMode(mode);
          return `Tageszeit ${PHASE_MODE_NAME[mode]}`;
        }
      }
    },
    [shell, wm, time, activeShell, goArea, router],
  );
}
