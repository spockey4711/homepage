"use client";

import { useRef, useState } from "react";

import { kernelLabel, osLabel, site } from "@/config/site";
import { trashItems } from "@/content/profile";
import { PHASE_NAME } from "@/lib/time/cologne-clock";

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
              <span
                className={item.href ? "t-ico t-ico-live" : "t-ico"}
                aria-hidden="true"
              />
              <span className="t-name">{item.name}</span>
              <span className="t-meta">{item.meta}</span>
              {item.href ? (
                <a className="t-open" href={item.href}>
                  Öffnen<span className="sr-only"> ({item.name})</span>
                </a>
              ) : (
                <span className="t-act">{item.note}</span>
              )}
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

/* ------------------------------------------------------------------ Browser (2001) */

const HOME = "/2001";

function Browser({ onClose }: { onClose(): void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);
  const nav = (fn: (w: Window) => void) => {
    const w = frame.current?.contentWindow;
    if (w) fn(w);
  };
  return (
    <FloatingWindow
      id="browser"
      group={null}
      title="Browser"
      meta="Stand 2001"
      width={1060}
      className="fwin-browser"
      bodyClassName="browser"
      onClose={onClose}
      closeLabel="Browser schließen"
    >
      <div className="br-toolbar" role="toolbar" aria-label="Browser-Steuerung">
        <button
          type="button"
          className="br-btn"
          onClick={() => nav((w) => w.history.back())}
        >
          <span className="br-ico br-back" aria-hidden="true" />
          Zurück
        </button>
        <button
          type="button"
          className="br-btn"
          onClick={() => nav((w) => w.history.forward())}
        >
          <span className="br-ico br-fwd" aria-hidden="true" />
          Vor
        </button>
        <button
          type="button"
          className="br-btn"
          onClick={() => {
            setLoading(true);
            nav((w) => w.location.reload());
          }}
        >
          <span className="br-ico br-reload" aria-hidden="true" />
          Neu laden
        </button>
        <button
          type="button"
          className="br-btn"
          onClick={() => {
            setLoading(true);
            nav((w) => w.location.assign(HOME));
          }}
        >
          <span className="br-ico br-home" aria-hidden="true" />
          Startseite
        </button>
        <span
          className={loading ? "br-throbber is-loading" : "br-throbber"}
          aria-hidden="true"
        >
          <i />
        </span>
      </div>
      <div className="br-location">
        <span className="br-loc-l" aria-hidden="true">
          Adresse:
        </span>
        <span className="br-loc-field">http://www.yannikwuenker.de/</span>
        <a className="br-out" href={HOME} target="_blank" rel="noopener">
          Im eigenen Tab öffnen
        </a>
      </div>
      <div className="br-view">
        <iframe
          ref={frame}
          src={HOME}
          title="yannikwuenker.de, Stand 2001"
          onLoad={() => setLoading(false)}
        />
      </div>
      <p className="br-status" role="status">
        {loading
          ? "Verbinde mit www.yannikwuenker.de ..."
          : "Dokument: Übermittelt."}
      </p>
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
  browser: Browser,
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
