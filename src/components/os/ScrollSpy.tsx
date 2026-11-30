"use client";

import { useEffect } from "react";

import { DOCK_GROUPS, type DockGroup } from "@/lib/os/windows";

import { useShell } from "./os-context";

function isGroup(v: string | undefined): v is DockGroup {
  return (DOCK_GROUPS as readonly string[]).includes(v ?? "");
}

/**
 * Mounted SpaceLabels. While one names the window or page on top, the scroll spy
 * stays quiet: otherwise scrolling the desktop under a window, or one window taking
 * over from another (blog list to post), would put a desktop's name back.
 */
let pinned = 0;

/** Tracks which desktop is in view: menu bar label and dock indicator follow it. */
export function ScrollSpy() {
  const { setSpaceLabel, setCurrentGroup } = useShell();

  useEffect(() => {
    let frame = 0;
    function spy() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (pinned > 0) return;
        const spaces = Array.from(
          document.querySelectorAll<HTMLElement>("[data-space]"),
        );
        if (spaces.length === 0) return;
        const probe = window.innerHeight * 0.4;
        let cur = spaces[0]!;
        for (const s of spaces)
          if (s.getBoundingClientRect().top <= probe) cur = s;
        const atEnd =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 4;
        if (atEnd) cur = spaces[spaces.length - 1]!;
        setSpaceLabel(cur.dataset.space ?? "");
        setCurrentGroup(isGroup(cur.dataset.group) ? cur.dataset.group : null);
      });
    }
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", spy);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", spy);
      window.removeEventListener("resize", spy);
      setCurrentGroup(null);
    };
  }, [setSpaceLabel, setCurrentGroup]);

  return null;
}

/** Sets the menu bar label on pages without desktops (case study, legal pages). */
export function SpaceLabel({ label }: { label: string }) {
  const { setSpaceLabel } = useShell();
  useEffect(() => {
    pinned += 1;
    setSpaceLabel(label);
    // Closed over a page with desktops: let the scroll spy name the one in view again.
    return () => {
      pinned -= 1;
      window.dispatchEvent(new Event("scroll"));
    };
  }, [label, setSpaceLabel]);
  return null;
}
