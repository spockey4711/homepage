"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";

import { Glyph } from "@/components/os/icons";
import { byIdOnPage } from "@/components/os/on-page";
import { useShell } from "@/components/os/os-context";
import { useHistoryLayer } from "@/components/os/use-history-layer";
import { windowName } from "@/components/os/window-name";
import { site } from "@/config/site";
import { reducedMotion } from "@/lib/a11y/settings";
import { openFolder } from "@/lib/os/finder";
import { searchWohin } from "@/lib/search/match";
import type { WohinEntry, WohinHit } from "@/lib/search/types";

import { useKeyboardInset } from "./use-keyboard-inset";

const CLOSE_MS = 200;
const noop = () => {};
/** The hit count is announced once typing pauses. */
const ANNOUNCE_MS = 300;

/** What a search hit is, shown at the end of its row. */
function kindLabel(entry: WohinEntry): string {
  switch (entry.kind) {
    case "section":
      return "Bereich";
    case "document":
      return "PDF";
    case "project":
      return "Case Study";
    case "file":
      return `Finder, ${entry.detail ?? ""}`;
    case "program":
      return "Programm";
    case "legal":
      return "Seite";
  }
}

/** The label with the matched parts in <mark>. */
function Marked({ hit }: { hit: WohinHit }) {
  const { label } = hit.entry;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of hit.marks) {
    if (start > at) parts.push(label.slice(at, start));
    parts.push(<mark key={start}>{label.slice(start, end)}</mark>);
    at = end;
  }
  if (at < label.length) parts.push(label.slice(at));
  return <>{parts}</>;
}

/**
 * A window that opened while the panel was still a modal dialog could not take focus
 * (everything outside was inert), and closing the dialog leaves it on <body>: hand it
 * to the window's name, where it lands when the window opens any other way.
 */
function focusOpenWindow() {
  const win = document.querySelector('.fwin[aria-modal="true"]');
  if (win) windowName(win)?.focus({ preventScroll: true });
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
    case "blog":
      return "/blog";
    case "external":
    case "document":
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
  } else if (entry.glyph) {
    glyph = <Glyph name={entry.glyph} />;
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
  /**
   * Runs once the dialog is really closed (the page is no longer inert), instead of
   * returning focus to the pill.
   */
  const after = useRef<(() => void) | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const layer = useHistoryLayer();
  const { isOpen } = layer;
  const [query, setQuery] = useState("");
  const hits = useMemo(() => searchWohin(index, query), [index, query]);
  const searching = query.trim() !== "";
  const [announced, setAnnounced] = useState("");
  useKeyboardInset(dialogRef, isOpen);

  useEffect(() => {
    const text = !searching
      ? ""
      : hits.length === 0
        ? "Keine Treffer"
        : `${hits.length} Treffer`;
    const timer = window.setTimeout(() => setAnnounced(text), ANNOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searching, hits.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const root = document.documentElement;
    if (isOpen) {
      wasOpen.current = true;
      if (!dialog.open) {
        dialog.showModal();
        root.classList.add("is-locked");
        // Touch: focus the title, so the keyboard does not cover the panel at once.
        // A fine pointer (with a real keyboard) can type right away.
        if (window.matchMedia("(pointer: coarse)").matches)
          titleRef.current?.focus();
        else searchRef.current?.focus();
      }
      const frame = requestAnimationFrame(() =>
        dialog.classList.add("is-shown"),
      );
      return () => cancelAnimationFrame(frame);
    }
    // Still closed since mount: nothing to finish (and no focus to move).
    if (!wasOpen.current) return;
    dialog.classList.remove("is-shown");
    const finish = () => {
      wasOpen.current = false;
      if (dialog.open) dialog.close();
      root.classList.remove("is-locked");
      setQuery("");
      const run = after.current;
      after.current = null;
      // Back to the pill; Safari does not focus a tapped button, so the dialog alone
      // would not restore it.
      if (run) run();
      else pillRef.current?.focus({ preventScroll: true });
    };
    if (!dialog.open || reducedMotion()) {
      finish();
      return;
    }
    const timer = window.setTimeout(finish, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  function go(entry: WohinEntry, e?: MouseEvent) {
    const a = entry.action;
    if (a.type === "document") {
      // The link opens the PDF in a new tab by itself; Enter in the search field
      // has no link to follow. Either way the panel closes behind it.
      if (!e) window.open(a.href, "_blank", "noopener");
      after.current = noop;
      layer.close();
      return;
    }
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
    }
    switch (a.type) {
      case "section":
      case "finder": {
        const anchor = a.type === "section" ? a.anchor : "dateien";
        const section = byIdOnPage(anchor);
        if (!section) {
          after.current = noop;
          layer.release();
          router.replace(`/#${anchor}`);
          return;
        }
        after.current = () => {
          // A Finder entry: unfold its folder before the jump, so it is in view.
          if (a.type === "finder") openFolder(a.folder);
          jumpTo(section);
        };
        layer.close();
        return;
      }
      case "caseStudy":
        // The case study takes over the panel's history entry: Back leads home.
        after.current = focusOpenWindow;
        layer.release();
        router.replace(`/projekte/${a.slug}`, { scroll: false });
        return;
      case "blog":
        // Like a case study: the blog's window takes over the panel's entry.
        after.current = focusOpenWindow;
        layer.release();
        router.replace("/blog", { scroll: false });
        return;
      case "page":
        after.current = noop;
        layer.release();
        router.replace(a.href);
        return;
      case "external":
        after.current = noop;
        layer.release();
        window.location.replace(a.href);
        return;
      case "app":
        // The app's sheet takes over the panel's history entry: Back closes it and
        // leaves the page, not the panel, behind. Focus the pill first, so the sheet
        // gives focus back to it.
        after.current = () => {
          pillRef.current?.focus({ preventScroll: true });
          openApp(a.app, pillRef.current, { replace: true });
        };
        layer.release();
        return;
    }
  }

  /** Arrow keys move through the hits; past either end they return to the field. */
  function onListKey(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>(".w-item") ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    const next = items[at + (e.key === "ArrowDown" ? 1 : -1)];
    (next ?? searchRef.current)?.focus();
  }

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      const first = hits[0];
      if (first) go(first.entry);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const items = listRef.current?.querySelectorAll<HTMLElement>(".w-item");
      if (!items?.length) return;
      e.preventDefault();
      items[e.key === "ArrowDown" ? 0 : items.length - 1]!.focus();
    }
  }

  const of = (kind: WohinEntry["kind"]) => index.filter((e) => e.kind === kind);
  const sections = of("section");
  const projects = of("project");
  // The blog is a place, not a tool: a chip next to the sections, not a program row
  // (it also keeps the panel from scrolling on a phone). Search finds it as a program.
  const blog = index.find((e) => e.action.type === "blog");
  const programs = of("program").filter((e) => e !== blog && !e.quiet);
  const legal = of("legal");
  const quiet = index.filter((e) => e.quiet);

  function row(
    entry: WohinEntry,
    extra?: ReactNode,
    hit?: WohinHit,
    first = false,
  ) {
    const content = (
      <>
        <RowIcon entry={entry} />
        <span className="w-name">
          {hit ? <Marked hit={hit} /> : entry.label}
        </span>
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
            className={first ? "w-item is-first" : "w-item"}
            onClick={(e) => go(entry, e)}
          >
            {content}
          </button>
        ) : (
          <a
            className={first ? "w-item is-first" : "w-item"}
            href={hrefOf(entry)}
            {...(entry.action.type === "document"
              ? { target: "_blank", rel: "noopener" }
              : {})}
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
          onClick={() => layer.open()}
        >
          {/* Named by its content, not aria-label, so the visible words stay in
              the name (WCAG 2.5.3): "ywOS, Wohin? Aktuell: Home". The OS name sits
              in the hidden part because a separate flex item would put a space
              before the comma. */}
          <span
            className="logo-blob"
            data-mono={site.monogram}
            aria-hidden="true"
          />
          <span className="pill-os" aria-hidden="true">
            {site.osName}
          </span>
          <span className="sr-only">{`${site.osName}, Wohin? Aktuell:`}</span>
          <span className="pill-sep" aria-hidden="true" />
          <span className="pill-where">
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
          // Escape clears the search first, then closes.
          if (query) {
            setQuery("");
            searchRef.current?.focus();
          } else layer.close();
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
          <div
            className="wohin-list"
            ref={listRef}
            onKeyDown={onListKey}
            onTouchMove={() => {
              // Swiping through the list puts the keyboard away.
              if (document.activeElement === searchRef.current)
                searchRef.current?.blur();
            }}
          >
            {searching ? (
              hits.length > 0 ? (
                <ul aria-label="Treffer">
                  {hits.map((h, i) =>
                    row(
                      h.entry,
                      <span className="w-kind">{kindLabel(h.entry)}</span>,
                      h,
                      i === 0,
                    ),
                  )}
                </ul>
              ) : (
                <p className="w-empty">Nichts gefunden für „{query.trim()}“.</p>
              )
            ) : (
              <>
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
                  {blog ? (
                    <li>
                      <a
                        className="w-chip"
                        href={hrefOf(blog)}
                        style={clay(blog.color)}
                        onClick={(e) => go(blog, e)}
                      >
                        {blog.label}
                      </a>
                    </li>
                  ) : null}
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
                <ul aria-labelledby="w-programme">
                  {programs.map((p) => row(p))}
                </ul>
                <div className="w-foot">
                  <ul className="w-legal" aria-label="Rechtliches">
                    {legal.map((l) => (
                      <li key={l.id}>
                        <a href={hrefOf(l)} onClick={(e) => go(l, e)}>
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {/* Settings ride along at the end of the row, set apart. */}
                  {quiet.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      className="w-quiet"
                      onClick={(e) => go(q, e)}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <p className="sr-only" role="status">
            {announced}
          </p>
          <search className="wohin-search">
            <label className="w-field">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="11" cy="11" r="6" />
                <path d="M15.5 15.5L20 20" />
              </svg>
              <span className="sr-only">Projekte und Bereiche durchsuchen</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder="Suchen"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onSearchKey}
              />
            </label>
          </search>
        </div>
      </dialog>
    </>
  );
}
