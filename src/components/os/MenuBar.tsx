"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { legalLinks } from "@/config/navigation";
import { site } from "@/config/site";
import { canArrange } from "@/lib/os/windows";
import { cologneClock } from "@/lib/time/cologne-clock";

import { ClockPopover } from "./ClockPopover";
import { useOsTime, useShell, useWm } from "./os-context";

type Open = "none" | "system" | "clock";

/** Closes a popover on outside pointer down. */
function useOutside(
  open: boolean,
  refs: React.RefObject<HTMLElement | null>[],
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      close();
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, refs, close]);
}

/**
 * Closes a popover on Escape, wherever focus is. Focus goes back to the button only
 * when it was in the menu bar or nowhere, never out of a window the visitor is in.
 */
function useEscape(
  open: boolean,
  bar: React.RefObject<HTMLElement | null>,
  close: (refocus: boolean) => void,
) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const at = document.activeElement;
      close(!at || at === document.body || !!bar.current?.contains(at));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, bar, close]);
}

/** The system menu's items, in order (roving focus of the APG menu pattern). */
function menuItems(menu: HTMLElement | null): HTMLElement[] {
  return menu
    ? [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    : [];
}

/** `load` is the training load slot (TrainingLoad), streamed in per request. */
export function MenuBar({ load }: { load: ReactNode }) {
  const [open, setOpen] = useState<Open>("none");
  const { spaceLabel, openApp } = useShell();
  const { reset, state: wmState } = useWm();
  const arrangeable = canArrange(wmState);
  const time = useOsTime();
  const sysId = useId();
  const clockId = useId();
  const sysBtn = useRef<HTMLButtonElement>(null);
  const sysPop = useRef<HTMLDivElement>(null);
  const clockBtn = useRef<HTMLButtonElement>(null);
  const clockPop = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [refs] = useState(() => [sysBtn, sysPop, clockBtn, clockPop]);
  const close = useCallback(() => setOpen("none"), []);
  useOutside(open !== "none", refs, close);
  const escape = useCallback(
    (refocus: boolean) => {
      setOpen("none");
      if (refocus) (open === "system" ? sysBtn : clockBtn).current?.focus();
    },
    [open],
  );
  useEscape(open !== "none", bar, escape);

  // Which item takes focus once the system menu has rendered open.
  const focusOnOpen = useRef<"first" | "last">("first");
  const focusItem = useCallback((at: "first" | "last") => {
    const items = menuItems(sysPop.current);
    (at === "last" ? items.at(-1) : items[0])?.focus();
  }, []);
  useEffect(() => {
    if (open === "system") focusItem(focusOnOpen.current);
  }, [open, focusItem]);

  function closeTo(btn: React.RefObject<HTMLButtonElement | null>) {
    setOpen("none");
    btn.current?.focus();
  }

  function openSystem(at: "first" | "last") {
    focusOnOpen.current = at;
    if (open === "system") focusItem(at);
    else setOpen("system");
  }

  /** Arrows, Home, End and the first letter move through the menu (APG menu). */
  function onMenuKey(e: React.KeyboardEvent<HTMLElement>) {
    const items = menuItems(sysPop.current);
    const i = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (e.key === "ArrowDown") next = items[(i + 1) % items.length];
    else if (e.key === "ArrowUp")
      next = items[(i - 1 + items.length) % items.length];
    else if (e.key === "Home") next = items[0];
    else if (e.key === "End") next = items.at(-1);
    else if (e.key === "Tab" && e.shiftKey) {
      e.preventDefault();
      closeTo(sysBtn);
      return;
    } else if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key.trim()
    ) {
      const key = e.key.toLocaleLowerCase("de");
      const rest = [...items.slice(i + 1), ...items.slice(0, i + 1)];
      next = rest.find((el) =>
        el.textContent?.trim().toLocaleLowerCase("de").startsWith(key),
      );
      if (!next) return;
    } else return;
    e.preventDefault();
    next?.focus();
  }

  return (
    <header ref={bar} className="menubar">
      <button
        ref={sysBtn}
        type="button"
        className="mb-logo"
        aria-haspopup="menu"
        aria-expanded={open === "system"}
        aria-controls={sysId}
        onClick={() =>
          open === "system" ? setOpen("none") : openSystem("first")
        }
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openSystem(e.key === "ArrowUp" ? "last" : "first");
          }
        }}
      >
        <span
          className="logo-blob"
          data-mono={site.monogram}
          aria-hidden="true"
        />
        <span className="mb-name">{site.osName}</span>
        <span className="sr-only"> Systemmenü</span>
      </button>
      <span className="mb-space" aria-hidden="true">
        <span className="mb-sep">/</span>
        <span data-testid="space-label">{spaceLabel}</span>
      </span>

      {/* Right after its button, so reading and Tab order follow what is seen. The
          popover is fixed, out of the flow, so nothing in the bar moves. */}
      <div
        ref={sysPop}
        className="pop glass sysmenu"
        id={sysId}
        hidden={open !== "system"}
        onBlur={(e) => {
          // Tab leaves the menu for the next item in the bar, and the menu closes.
          const to = e.relatedTarget;
          if (to && !sysPop.current?.contains(to) && to !== sysBtn.current)
            setOpen("none");
        }}
      >
        <ul role="menu" aria-label="Systemmenü" onKeyDown={onMenuKey}>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="sm-item"
              onClick={() => {
                closeTo(sysBtn);
                openApp("system");
              }}
            >
              Über dieses System
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="sm-item"
              onClick={() => {
                // The window gives focus back to the menu button, not the hidden item.
                closeTo(sysBtn);
                openApp("bedienung");
              }}
            >
              Bedienungshilfen
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="sm-item"
              // Greyed out while nothing is moved or folded, like macOS: it stays in
              // the menu and focusable, it only does nothing.
              aria-disabled={arrangeable ? undefined : true}
              onClick={() => {
                if (!arrangeable) return;
                reset();
                closeTo(sysBtn);
              }}
            >
              Fenster anordnen
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="sm-item"
              aria-haspopup="dialog"
              onClick={() => {
                // Focus the menu button first, so the dialog gives focus back to it.
                closeTo(sysBtn);
                openApp("benutzer");
              }}
            >
              Benutzer wechseln
            </button>
          </li>
          {legalLinks.map(({ label, href }, i) => (
            <li key={href} role="none" className={i === 0 ? "sep" : undefined}>
              <Link
                className="sm-item"
                role="menuitem"
                tabIndex={-1}
                href={href}
                onClick={() => setOpen("none")}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-right">
        {load}
        <button
          ref={clockBtn}
          className="mb-clock"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open === "clock"}
          aria-controls={open === "clock" ? clockId : undefined}
          onClick={() => setOpen(open === "clock" ? "none" : "clock")}
        >
          <span className="phase-dot" aria-hidden="true" />
          <span className="sr-only">Uhrzeit in </span>Köln{" "}
          <b data-testid="clock">
            {time.minute === null ? "--:--" : cologneClock.hhmm(time.minute)}
          </b>
        </button>
      </div>

      {/* The popover itself is the header's child, no wrapper: an in-flow box here
          would be a flex item and add a gap that shifts the right side. */}
      {open === "clock" ? <ClockPopover ref={clockPop} id={clockId} /> : null}
    </header>
  );
}
