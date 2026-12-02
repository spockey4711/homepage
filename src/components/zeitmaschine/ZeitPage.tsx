import type { Metadata } from "next";
import Link from "next/link";

import { PagesCss } from "@/components/os/RouteCss";
import { HidePill, TouchArea } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import {
  zeitHref,
  zeitLabel,
  zeitVersions,
  type ZeitVersion,
} from "@/content/zeitmaschine";
import { pageMetadata } from "@/lib/seo/metadata";

import { CurrentMark } from "./CurrentMark";
import { ZeitAbout, ZeitAction, ZeitAddress, ZeitScreen } from "./ZeitParts";

export function zeitMetadata(v: ZeitVersion): Promise<Metadata> {
  return pageMetadata({
    title: `Zeitmaschine, ${zeitLabel(v)}`,
    description: `Zeitmaschine: alle bisherigen Homepages von Yannik Wünker. ${zeitLabel(v)}: ${v.facts.join(", ")}.`,
    path: zeitHref(v.id),
  });
}

// Links to a version page never prefetch: in Next.js 16.4.6, prefetching a version page
// loops on the @modal catch-all segment (thousands of requests per second, HOME-143,
// tests/e2e/privacy.spec.ts). The pages are static, so a click loads them fast anyway.

/** Previous or next version; without one, a disabled stand-in keeps the layout. */
function Step({ to, dir }: { to?: ZeitVersion; dir: "prev" | "next" }) {
  const label = dir === "prev" ? "Zurück" : "Vor";
  const cls = `zm-nav zm-${dir}`;
  if (!to)
    return (
      <span className={cls} aria-disabled="true">
        <span className="sr-only">{label}</span>
      </span>
    );
  return (
    <Link
      className={cls}
      href={zeitHref(to.id)}
      replace
      prefetch={false}
      scroll={false}
      title={zeitLabel(to)}
    >
      <span className="sr-only">
        {label}: {zeitLabel(to)}
      </span>
    </Link>
  );
}

/**
 * /zeitmaschine as a page: the version picker on top, then the version. Mobile reaches it
 * from "Wohin?", the Finder and the trash; on the desktop it is the window's direct link.
 * Switching versions replaces the history entry, so Back always leaves the time machine.
 */
export function ZeitPage({ version: v }: { version: ZeitVersion }) {
  const at = zeitVersions.indexOf(v);
  return (
    <main id="main" className="case-page zm-page">
      <PagesCss />
      <HidePill />
      <TouchArea selector=".zm-nav, .zm-act, .zm-paged .zm-mark" />
      <SpaceLabel label="Zeitmaschine" />
      <article className="win zm-win" aria-labelledby="zm-title">
        <div className="win-bar">
          <Link className="shade shade-x" href="/">
            <span className="sr-only">
              Zeitmaschine schließen, zurück zum Desktop
            </span>
          </Link>
          <h1 className="win-title" id="zm-title">
            Zeitmaschine
          </h1>
          <span className="grip" aria-hidden="true" />
          <span className="win-meta">{zeitVersions.length} Versionen</span>
        </div>
        <div className="zm zm-paged">
          <nav className="zm-marks" aria-label="Versionen">
            <ol>
              {zeitVersions.map((b) => (
                <li key={b.id}>
                  <Link
                    className="zm-mark"
                    href={zeitHref(b.id)}
                    replace
                    prefetch={false}
                    scroll={false}
                    aria-current={b.id === v.id ? "page" : undefined}
                  >
                    {zeitLabel(b)}
                  </Link>
                </li>
              ))}
            </ol>
            <CurrentMark />
          </nav>
          <div className="zm-bar">
            <Step to={zeitVersions[at - 1]} dir="prev" />
            <Step to={zeitVersions[at + 1]} dir="next" />
            <ZeitAddress version={v} />
          </div>
          <div className="zm-head">
            <h2 className="zm-title">{zeitLabel(v)}</h2>
            <ZeitAction version={v} newTab={false} />
          </div>
          <ZeitAbout version={v} />
          <div className="zm-view">
            <ZeitScreen version={v} live2001={false} />
          </div>
        </div>
      </article>
      {/* Mobile: where the ywOS pill sits, like in the case study. */}
      <Link className="cs-back only-mobile" href="/">
        Zurück
      </Link>
    </main>
  );
}
