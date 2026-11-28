"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import {
  ZeitAbout,
  ZeitAction,
  ZeitAddress,
  ZeitScreen,
} from "@/components/zeitmaschine/ZeitParts";
import { kernelLabel, osLabel, site } from "@/config/site";
import { trashItems } from "@/content/profile";
import {
  ZEIT_IDS,
  zeitHref,
  zeitLabel,
  zeitVersions,
  type ZeitId,
} from "@/content/zeitmaschine";
import { PHASE_NAME } from "@/lib/time/cologne-clock";
import { useShellCapabilities } from "@/shells/active-shell";

import { DemoWindow } from "./DemoWindow";
import { FloatingWindow } from "./FloatingWindow";
import { useOsTime, useShell, useWm, type AppId } from "./os-context";

function restartClass(el: HTMLElement | null, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/* ------------------------------------------------------------------ Papierkorb */

function Trash({ onClose }: { onClose(): void }) {
  const [msg, setMsg] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);
  const { openApp, setZeit } = useShell();
  const { modalWindows } = useShellCapabilities();
  return (
    <FloatingWindow
      id="trash"
      group={null}
      title="Papierkorb"
      meta={`${trashItems.length} Objekte`}
      width={560}
      onClose={onClose}
    >
      <div className="trash-body" ref={bodyRef}>
        <ul className="trash-list">
          {trashItems.map((item) => (
            <li key={item.name}>
              <span className="t-ico" aria-hidden="true" />
              <span className="t-name">{item.name}</span>
              <span className="t-meta">{item.meta}</span>
              {/* The desktop opens the time machine window, mobile its page. */}
              <Link
                className="t-open"
                href={zeitHref(item.zeit)}
                onClick={(e) => {
                  if (modalWindows) {
                    onClose();
                    return;
                  }
                  e.preventDefault();
                  setZeit(item.zeit);
                  openApp("browser");
                }}
              >
                Öffnen<span className="sr-only"> ({item.name})</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="trash-foot">
          <p role="status">{msg}</p>
          <button
            type="button"
            className="btn btn-ghost btn-s"
            onClick={() => {
              restartClass(
                bodyRef.current?.closest(".fwin") as HTMLElement | null,
                "is-denied",
              );
              setMsg("Geht nicht: portfolio-garage ist noch geöffnet.");
            }}
          >
            Papierkorb leeren
          </button>
        </div>
      </div>
    </FloatingWindow>
  );
}

/* ------------------------------------------------------------------ Zeitmaschine */

/** The old browser, now an archive of every homepage so far (src/content/zeitmaschine.ts). */
function Zeitmaschine({ onClose }: { onClose(): void }) {
  const { zeit, setZeit } = useShell();
  const viewRef = useRef<HTMLDivElement>(null);
  const at = Math.max(0, ZEIT_IDS.indexOf(zeit));
  const v = zeitVersions[at]!;
  const prev = zeitVersions[at - 1];
  const next = zeitVersions[at + 1];
  const go = (id: ZeitId) => {
    setZeit(id);
    viewRef.current?.scrollTo({ top: 0 });
  };
  return (
    <FloatingWindow
      id="browser"
      group={null}
      title="Zeitmaschine"
      meta={`${zeitVersions.length} Versionen`}
      width={1060}
      className="fwin-browser"
      bodyClassName="zm zm-window"
      onClose={onClose}
      closeLabel="Zeitmaschine schließen"
    >
      <div
        className="zm-bar"
        role="toolbar"
        aria-label="Zeitmaschine-Steuerung"
      >
        <button
          type="button"
          className="zm-nav zm-prev"
          disabled={!prev}
          title={prev ? zeitLabel(prev) : undefined}
          onClick={() => prev && go(prev.id)}
        >
          <span className="sr-only">Zurück</span>
        </button>
        <button
          type="button"
          className="zm-nav zm-next"
          disabled={!next}
          title={next ? zeitLabel(next) : undefined}
          onClick={() => next && go(next.id)}
        >
          <span className="sr-only">Vor</span>
        </button>
        <ZeitAddress version={v} />
        <ZeitAction version={v} newTab />
      </div>
      <nav className="zm-marks" aria-label="Versionen">
        <ol>
          {zeitVersions.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                className="zm-mark"
                aria-current={b.id === v.id ? "true" : undefined}
                onClick={() => go(b.id)}
              >
                {zeitLabel(b)}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div
        className="zm-view"
        ref={viewRef}
        role="region"
        aria-label={zeitLabel(v)}
        tabIndex={0}
      >
        <ZeitScreen key={v.id} version={v} live2001 />
      </div>
      <ZeitAbout version={v} />
    </FloatingWindow>
  );
}

/* ------------------------------------------------------------------ Über dieses System */

function About({ onClose }: { onClose(): void }) {
  const { phase } = useOsTime();
  const { state, reset } = useWm();
  const open = Object.keys(state.windows).length;
  return (
    <FloatingWindow
      id="system"
      group={null}
      title="Über dieses System"
      width={420}
      onClose={onClose}
    >
      <div className="about-sys">
        <span
          className="logo-blob about-logo"
          data-mono={site.monogram}
          aria-hidden="true"
        />
        <p className="about-name">{site.osName}</p>
        <p className="about-tag">
          {site.osTagline} of {site.owner}
        </p>
        <dl className="about-specs">
          <div>
            <dt>Version</dt>
            <dd>{osLabel}</dd>
          </div>
          <div>
            <dt>Kernel</dt>
            <dd>{kernelLabel}</dd>
          </div>
          <div>
            <dt>Standort</dt>
            <dd>{site.city}</dd>
          </div>
          <div>
            <dt>Tageszeit</dt>
            <dd>{phase ? PHASE_NAME[phase] : "Tag"}</dd>
          </div>
          <div>
            <dt>Fenster</dt>
            <dd>{open} offen</dd>
          </div>
        </dl>
        <button type="button" className="btn btn-ghost btn-s" onClick={reset}>
          Fenster anordnen
        </button>
      </div>
    </FloatingWindow>
  );
}

const APPS: Record<AppId, (props: { onClose(): void }) => React.ReactNode> = {
  trash: Trash,
  browser: Zeitmaschine,
  system: About,
  zimmer: ({ onClose }) => <DemoWindow id="zimmer" onClose={onClose} />,
};

/** Renders the floating app windows that are currently open. */
export function Apps() {
  const { openApps, closeApp } = useShell();
  return (
    <>
      {openApps.map((id) => {
        const App = APPS[id];
        return <App key={id} onClose={() => closeApp(id)} />;
      })}
    </>
  );
}
