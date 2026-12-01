// The time machine: every homepage Yannik has built so far, oldest first. Facts only;
// the one line per version is Yannik's to write (`line` stays a placeholder).
//
// Screenshots live in public/zeitmaschine/ (desktop 1440 px wide at 1x, mobile 390 px
// wide at 2x, AVIF). Nothing is embedded from another domain: the 2001 page is our own
// static file (the window frames it), everything else is a picture.

import { garageUrl, site } from "@/config/site";
import type { CheckedOn } from "@/lib/content/freshness";

export const ZEIT_IDS = [
  "2001",
  "webpage",
  "astro",
  "pressroom",
  "garage",
  "ywos",
] as const;
export type ZeitId = (typeof ZEIT_IDS)[number];

export interface ZeitShot {
  src: string;
  width: number;
  height: number;
}

export interface ZeitVersion {
  id: ZeitId;
  /** "2001", "2025", "2026" or "heute". */
  year: string;
  title: string;
  /** Fake address shown in the address bar. */
  url: string;
  /** Short facts (stack, language, how it ended). */
  facts: readonly string[];
  /** Yannik's sentence about this version. */
  line: string;
  /** Full-page screenshots; `alt` describes both. */
  shot?: { alt: string; desktop: ZeitShot; mobile: ZeitShot };
  /** A page of this site that shows the version itself (the 2001 page). */
  page?: string;
  /** The version is still online: "live öffnen" in a new tab. */
  live?: string;
  /** The version the visitor is looking at right now. */
  here?: boolean;
  /** Last check of the facts of the version "heute" (docs/QUALITAET.md, K5). */
  checked?: CheckedOn;
}

/** Desktop shots are 1440 px wide at 1x, mobile shots 390 px at 2x. */
function shots(name: string, desktopHeight: number, mobileHeight: number) {
  return {
    desktop: {
      src: `/zeitmaschine/${name}-desktop.avif`,
      width: 1440,
      height: desktopHeight,
    },
    mobile: {
      src: `/zeitmaschine/${name}-mobile.avif`,
      width: 780,
      height: mobileHeight,
    },
  };
}

export const zeitVersions: readonly ZeitVersion[] = [
  {
    id: "2001",
    year: "2001",
    title: "2001",
    url: "http://www.yannikwuenker.de/",
    facts: ["fiktiv", "ich war damals minus 5"],
    line: "So hätte meine Homepage ausgesehen, wenn ich 2001 schon eine gehabt hätte.",
    // The window embeds the page itself; the page /zeitmaschine shows this shot.
    shot: {
      alt: "Die Homepage im Stil von 2001: Laufband, Navigation links, ausgewählte Arbeit, Verzeichnis, Gästebuch und Webring",
      ...shots("2001", 4334, 14734),
    },
    page: "/2001",
  },
  {
    id: "webpage",
    year: "2025",
    title: "Webpage",
    url: "https://yannikwuenker.de/",
    facts: ["Vanilla JS", "englisch", "Ausschnitt"],
    line: "Meine erste eigene Seite, noch ohne Framework und auf Englisch.",
    shot: {
      alt: "Die Webpage von 2025: dunkle Seite mit großem YW-Logo, Begrüßung auf Englisch und drei Blogartikeln",
      ...shots("webpage", 2009, 4954),
    },
  },
  {
    id: "astro",
    year: "2026",
    title: "Portfolio (Astro)",
    url: "http://localhost:4321/",
    facts: ["Astro", "nach 1 Tag abgebrochen"],
    line: "Sah aus wie jedes andere Portfolio, deshalb habe ich es liegen lassen.",
    shot: {
      alt: "Das Astro-Portfolio: Name groß in einem Drahtgitter-Raum, daneben eine gezeichnete Figur mit Laptop",
      ...shots("astro", 900, 1918),
    },
  },
  {
    id: "pressroom",
    year: "2026",
    title: "Pressroom",
    url: "https://yannikwuenker.de/",
    facts: ["Next.js"],
    line: "Meine Seite wie eine Zeitung, ruhig und auf Papier gedacht.",
    shot: {
      alt: "Pressroom: Name in Versalien auf beigem Papier, Projektkarten für Fuelivo, Aurelian und DevBlueprint, darunter Werdegang und Kontakt",
      ...shots("pressroom", 4400, 11574),
    },
  },
  {
    id: "garage",
    year: "2026",
    title: "Garage",
    url: "https://garage.yannikwuenker.de/",
    facts: ["Next.js", "three.js", "3D-Werkstatt"],
    line: "Meine Werkstatt in 3D, mit dem Rennrad auf dem Montageständer.",
    shot: {
      alt: "Die Garage: eine 3D-Werkstatt mit Rennrad auf dem Montageständer, darunter Projekte, Blog und Über mich",
      ...shots("garage", 2719, 6318),
    },
    live: garageUrl,
  },
  {
    id: "ywos",
    year: "heute",
    title: site.osName,
    url: `${site.url.replace(/\/$/, "")}/`,
    facts: ["Next.js"],
    line: "Die Seite, auf der du gerade bist: meine Homepage als kleines Betriebssystem.",
    here: true,
    checked: "2026-11-28",
  },
];

export function getZeitVersion(id: string): ZeitVersion | undefined {
  return zeitVersions.find((v) => v.id === id);
}

/** Bookmark label: "2001", "2025 · Webpage", "heute · ywOS". */
export function zeitLabel(v: ZeitVersion): string {
  return v.year === v.title ? v.title : `${v.year} · ${v.title}`;
}

/** The page of a version on its own: /zeitmaschine for the first, else /zeitmaschine/<id>. */
export function zeitHref(id: ZeitId): string {
  return id === ZEIT_IDS[0] ? "/zeitmaschine" : `/zeitmaschine/${id}`;
}
