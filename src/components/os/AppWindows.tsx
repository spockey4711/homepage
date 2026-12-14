"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { LazyWerkbank as Werkbank } from "@/components/werkbank/LazyWerkbank";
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
import { clayStyle } from "@/lib/os/clay";
import { canArrange } from "@/lib/os/windows";
import { PHASE_NAME } from "@/lib/time/cologne-clock";
import { useShellCapabilities } from "@/shells/active-shell";

import { Bedienungshilfen } from "./Bedienungshilfen";
import { DemoWindow } from "./DemoWindow";
import { FloatingWindow } from "./FloatingWindow";
import { Glyph } from "./icons";
import { useOsTime, useShell, useWm, type AppId } from "./os-context";
import { Systembericht } from "./Systembericht";
import { TimeControls } from "./TimeControls";
import { UserSwitch } from "./UserSwitch";

function restartClass(el: HTMLElement | null, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/* ------------------------------------------------------------------ Papierkorb */

interface AppProps {
  onClose(): void;
  /** Playing its closing animation (mobile sheet). */
  leaving: boolean;
  /** Server-rendered parts of apps, passed in from the layout. */
  slots: AppSlots;
}

export interface AppSlots {
  /** The workbench's commit notes (WerkbankNotes). */
  werkbankNotes?: React.ReactNode;
}

function Trash({ onClose, leaving }: AppProps) {
  const [msg, setMsg] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { openApp, closeApp, setZeit } = useShell();
  const { modalWindows } = useShellCapabilities();
  return (
    <FloatingWindow
      id="trash"
      group={null}
      title="Papierkorb"
      meta={`${trashItems.length} Objekte`}
      width={560}
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
    >
      <div className="trash-body" ref={bodyRef}>
        <ul className="trash-list">
          {trashItems.map((item) => (
            <li key={item.name}>
              <span
                className="ico t-ico"
                style={clayStyle("sand")}
                aria-hidden="true"
              >
                <Glyph name="seite" />
              </span>
              <span className="t-name">{item.name}</span>
              <span className="t-meta">{item.meta}</span>
              {/* The desktop opens the time machine window, mobile its page, which
                  takes over the sheet's history entry: Back leads to the page below. */}
              <Link
                className="t-open"
                href={zeitHref(item.zeit)}
                // Never prefetch a version page: it loops in Next.js 16.4.6 (see
                // src/components/zeitmaschine/ZeitPage.tsx).
                prefetch={false}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  if (modalWindows) {
                    closeApp("trash", { release: true });
                    router.replace(zeitHref(item.zeit));
                    return;
                  }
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
function Zeitmaschine({ onClose, leaving }: AppProps) {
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
      modal
      leaving={leaving}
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

function About({ onClose, leaving }: AppProps) {
  const { phase } = useOsTime();
  const { state, reset } = useWm();
  const { openApp, closeApp } = useShell();
  const { modalWindows } = useShellCapabilities();
  const open = Object.keys(state.windows).length;
  // Like "Weitere Infos" on a Mac: the desktop keeps this window open next to the
  // report; the phone's one sheet hands its history entry over to the report's sheet.
  function openReport(e: React.MouseEvent<HTMLButtonElement>) {
    if (modalWindows) {
      closeApp("system", { release: true });
      openApp("bericht", null, { replace: true });
      return;
    }
    // Safari does not focus a clicked button; the report gives focus back to it.
    e.currentTarget.focus({ preventScroll: true });
    openApp("bericht", e.currentTarget);
  }
  return (
    <FloatingWindow
      id="system"
      group={null}
      title="Über dieses System"
      width={420}
      className="fwin-system"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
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
          {/* Window rows mean nothing on the phone, which has no windows to arrange. */}
          <div className="about-wins">
            <dt>Fenster</dt>
            <dd>{open} offen</dd>
          </div>
        </dl>
        <div className="about-acts">
          <button
            type="button"
            className="btn btn-ghost btn-s"
            aria-haspopup="dialog"
            onClick={openReport}
          >
            Systembericht …
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-s about-wins"
            aria-disabled={canArrange(state) ? undefined : true}
            onClick={() => {
              if (canArrange(state)) reset();
            }}
          >
            Fenster anordnen
          </button>
        </div>
      </div>
    </FloatingWindow>
  );
}

/* ------------------------------------------------------------------ Tageszeit */

/** The phone's form of the menu bar clock popover, opened from the hero's clock chip. */
function Tageszeit({ onClose, leaving }: AppProps) {
  const { dayLabel } = useOsTime();
  return (
    <FloatingWindow
      id="tageszeit"
      group={null}
      title="Tageszeit"
      meta={dayLabel ? `${site.city}, ${dayLabel}` : site.city}
      width={420}
      className="fwin-tageszeit"
      bodyClassName="tz-body"
      onClose={onClose}
      modal
      sheet
      leaving={leaving}
      returnFocusTo=".here"
    >
      <TimeControls />
    </FloatingWindow>
  );
}

const APPS: Record<AppId, (props: AppProps) => React.ReactNode> = {
  trash: Trash,
  browser: Zeitmaschine,
  system: About,
  bericht: Systembericht,
  tageszeit: Tageszeit,
  benutzer: UserSwitch,
  bedienung: Bedienungshilfen,
  zimmer: ({ onClose, leaving }) => (
    <DemoWindow id="zimmer" onClose={onClose} leaving={leaving} />
  ),
  werkbank: ({ onClose, leaving, slots }) => (
    <Werkbank notes={slots.werkbankNotes} onClose={onClose} leaving={leaving} />
  ),
};

/** Renders the floating app windows that are currently open (loaded by Apps). */
export function AppWindows(slots: AppSlots) {
  const { openApps, leavingApps, closeApp } = useShell();
  return (
    <>
      {openApps.map((id) => {
        const App = APPS[id];
        return (
          <App
            key={id}
            onClose={() => closeApp(id)}
            leaving={leavingApps.includes(id)}
            slots={slots}
          />
        );
      })}
    </>
  );
}
