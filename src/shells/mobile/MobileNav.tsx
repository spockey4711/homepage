"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

import { Glyph } from "@/components/os/icons";
import { useShell } from "@/components/os/os-context";
import { useHistoryLayer } from "@/components/os/use-history-layer";
import { site } from "@/config/site";
import type { WohinEntry } from "@/lib/search/types";

const CLOSE_MS = 200;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scrolls to a section and puts focus on its heading (docs/MOBIL-FEINPLANUNG.md, 4). */
function jumpTo(section: HTMLElement) {
  const labelledBy = section.getAttribute("aria-labelledby");
  const heading =
    (labelledBy ? document.getElementById(labelledBy) : null) ??
    section.querySelector<HTMLElement>("h1, h2");
  section.scrollIntoView({
    behavior: reducedMotion() ? "auto" : "smooth",
    block: "start",
  });
  if (heading) {
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

/** Where a link of an entry points without script. */
export function hrefOf(entry: WohinEntry): string {
  const a = entry.action;
  switch (a.type) {
    case "section":
      return `/#${a.anchor}`;
    case "caseStudy":
      return `/projekte/${a.slug}`;
    case "external":
      return a.href;
    case "finder":
      return "/#dateien";
    case "page":
      return a.href;
    case "app":
      return "";
  }
}

function clay(color: WohinEntry["color"]): CSSProperties {
  return { "--c": `var(--clay-${color ?? "sand"})` } as CSSProperties;
}

/** The leading clay tile of a row. */
function RowIcon({ entry }: { entry: WohinEntry }) {
  const a = entry.action;
  let glyph: ReactNode;
  if (a.type === "app") {
    glyph =
      a.app === "system" ? (
        <span className="w-mono">{site.monogram}</span>
      ) : (
        <Glyph name={a.app} />
      );
  } else if (a.type === "section") {
    glyph = <Glyph name={a.anchor as "start"} />;
  } else if (a.type === "finder") {
    glyph = <Glyph name="dateien" />;
  } else {
    glyph = <span className="w-mono">{entry.label.slice(0, 1)}</span>;
  }
  return (
    <span className="ico w-ico" style={clay(entry.color)} aria-hidden="true">
      {glyph}
    </span>
  );
}

export interface MobileNavProps {
  index: readonly WohinEntry[];
  /** Number of all Finder entries, for "Alle 14 im Finder". */
  finderCount: number;
}

/**
 * Mobile navigation: the ywOS pill at the bottom and the "Wohin?" panel it opens
 * (docs/MOBIL-FEINPLANUNG.md, section 4). The panel is a native modal <dialog> on a
 * history layer, so Back, X, Escape and a tap on the scrim all close it.
 */
export function MobileNav({ index, finderCount }: MobileNavProps) {
  const router = useRouter();
  const { spaceLabel, currentGroup, openApp } = useShell();
  const pillRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Runs once the dialog is really closed (the page is no longer inert). */
  const after = useRef<(() => void) | null>(null);
  const layer = useHistoryLayer();
  const { isOpen } = layer;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const root = document.documentElement;
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
        root.classList.add("is-locked");
        // Touch: focus the title, so the keyboard does not cover the panel at once.
        titleRef.current?.focus();
      }
      const frame = requestAnimationFrame(() =>
        dialog.classList.add("is-shown"),
      );
      return () => cancelAnimationFrame(frame);
    }
    dialog.classList.remove("is-shown");
    const finish = () => {
      if (dialog.open) dialog.close();
      root.classList.remove("is-locked");
      const run = after.current;
      after.current = null;
      run?.();
    };
    if (!dialog.open || reducedMotion()) {
      finish();
      return;
    }
    const timer = window.setTimeout(finish, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  function go(entry: WohinEntry, e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const a = entry.action;
    switch (a.type) {
      case "section":
      case "finder": {
        const anchor = a.type === "section" ? a.anchor : "dateien";
        const section = document.getElementById(anchor);
        if (!section) {
          layer.release();
          router.replace(`/#${anchor}`);
          return;
        }
        after.current = () => jumpTo(section);
        layer.close();
        return;
      }
      case "caseStudy":
        // The case study takes over the panel's history entry: Back leads home.
        layer.release();
        router.replace(`/projekte/${a.slug}`, { scroll: false });
        return;
      case "page":
        layer.release();
        router.replace(a.href);
        return;
      case "external":
        layer.release();
        window.location.replace(a.href);
        return;
      case "app":
        after.current = () => openApp(a.app, pillRef.current);
        layer.close();
        return;
    }
  }

  const of = (kind: WohinEntry["kind"]) => index.filter((e) => e.kind === kind);
  const sections = of("section");
  const projects = of("project");
  const programs = of("program");
  const legal = of("legal");

  function row(entry: WohinEntry, extra?: ReactNode) {
    const content = (
      <>
        <RowIcon entry={entry} />
        <span className="w-name">{entry.label}</span>
        {extra ??
          (entry.detail ? (
            <span className="w-kind">{entry.detail}</span>
          ) : null)}
      </>
    );
    return (
      <li key={entry.id}>
        {entry.action.type === "app" ? (
          <button
            type="button"
            className="w-item"
            onClick={(e) => go(entry, e)}
          >
            {content}
          </button>
        ) : (
          <a
            className="w-item"
            href={hrefOf(entry)}
            onClick={(e) => go(entry, e)}
          >
            {content}
          </a>
        )}
      </li>
    );
  }

  const finder: WohinEntry = {
    id: "finder:all",
    kind: "file",
    label: `Alle ${finderCount} im Finder`,
    keywords: [],
    color: "mint",
    action: { type: "finder", folder: "fertig" },
  };

  return (
    <>
      <nav className="pill-nav" aria-label="Hauptnavigation">
        <button
          ref={pillRef}
          type="button"
          className="pill"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls="wohin"
          aria-label={`${site.osName}, Wohin? Aktuell: ${spaceLabel}`}
          onClick={() => layer.open()}
        >
          <span
            className="logo-blob"
            data-mono={site.monogram}
            aria-hidden="true"
          />
          <span className="pill-os" aria-hidden="true">
            {site.osName}
          </span>
          <span className="pill-sep" aria-hidden="true" />
          <span className="pill-where" aria-hidden="true">
            <span key={spaceLabel} className="pill-label">
              {spaceLabel}
            </span>
          </span>
          <span className="pill-chev" aria-hidden="true" />
        </button>
      </nav>

      <dialog
        ref={dialogRef}
        id="wohin"
        className="wohin"
        aria-labelledby="wohin-h"
        onCancel={(e) => {
          e.preventDefault();
          layer.close();
        }}
        onClose={() => {
          // Closed by the browser itself (e.g. a repeated Escape): follow with the layer.
          if (isOpen) layer.close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) layer.close();
        }}
      >
        <div className="wohin-panel">
          <div className="wohin-top">
            <h2 className="wohin-h" id="wohin-h" tabIndex={-1} ref={titleRef}>
              Wohin?
            </h2>
            <button
              type="button"
              className="wohin-x"
              onClick={() => layer.close()}
            >
              <span className="sr-only">Schließen</span>
            </button>
          </div>
          <div className="wohin-list">
            <ul className="w-chips" aria-label="Bereiche">
              {sections.map((s) => {
                const anchor =
                  s.action.type === "section" ? s.action.anchor : "";
                return (
                  <li key={s.id}>
                    <a
                      className="w-chip"
                      href={hrefOf(s)}
                      style={clay(s.color)}
                      aria-current={
                        currentGroup === anchor ? "location" : undefined
                      }
                      onClick={(e) => go(s, e)}
                    >
                      {s.label}
                    </a>
                  </li>
                );
              })}
            </ul>
            <h3 className="w-group" id="w-projekte">
              Projekte
            </h3>
            <ul aria-labelledby="w-projekte">
              {projects.map((p) => row(p))}
              {row(finder, <span className="w-go" aria-hidden="true" />)}
            </ul>
            <h3 className="w-group" id="w-programme">
              Programme
            </h3>
            <ul aria-labelledby="w-programme">{programs.map((p) => row(p))}</ul>
            <ul className="w-legal" aria-label="Rechtliches">
              {legal.map((l) => (
                <li key={l.id}>
                  <a href={hrefOf(l)} onClick={(e) => go(l, e)}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </dialog>
    </>
  );
}
