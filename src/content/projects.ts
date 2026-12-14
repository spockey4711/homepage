// All project facts in one typed place. Visible prose (teasers, case study bodies)
// lives in content/projekte/<slug>.mdx and is written by Yannik.
//
// Rules (AGENTS.md): no paused or abandoned projects,
// no status labels, no forks or projects built on someone else's base, and the
// NDA capstone project is never named.

import type { StaticImageData } from "next/image";

import type { IconName } from "@/components/os/icons";
import type { ClayColor } from "@/config/navigation";
import type { DemoId } from "@/content/demos";
import { job } from "@/content/profile";
import type { CheckedOn } from "@/lib/content/freshness";

import fuelivoDesktop from "../../assets/live/fuelivo.de-desktop.png";
import devblueprintLanding from "../../assets/projects/devblueprint/landing-desktop.png";
import micropadExploded from "../../assets/projects/micro-pad/case-render-exploded.png";
import micropadHero from "../../assets/projects/micro-pad/case-render-hero.png";

export const FEATURED_SLUGS = ["fuelivo", "devblueprint", "hockey-videoanalyse", "micro-pad", "iw-patentdaten"] as const;
export type FeaturedSlug = (typeof FEATURED_SLUGS)[number];

export interface ProjectLink {
  label: string;
  href: string;
}

export interface ProjectShot {
  /** "photo" = screenshot, "dark" = dark screenshot, "render" = product render on light ground. */
  kind: "photo" | "dark" | "render";
  src: StaticImageData;
  alt: string;
  /** Second image toggled by the "Explosionsansicht" button (micro-pad). */
  exploded?: StaticImageData;
}

export interface FeaturedProject {
  slug: FeaturedSlug;
  name: string;
  /** Small text on the right of the window title bar. */
  windowMeta: string;
  /** Clay colour of the project (card tab on mobile, "Wohin?" row). */
  color: ClayColor;
  /** Its glyph from the family (docs/ICONS.md): "Wohin?" row, desktop icon. */
  glyph: IconName;
  tags: string[];
  stack: string;
  links: ProjectLink[];
  /** null = no picture yet, the window shows a drawn placeholder. */
  shot: ProjectShot | null;
  /** Extra search terms for "Wohin?" beyond stack and tags. Never shown. */
  keywords?: readonly string[];
  /** Last check of the time-bound tags ("live", counts, "seit"), docs/QUALITAET.md K5. */
  checked: CheckedOn;
}

export const featuredProjects: readonly FeaturedProject[] = [
  {
    slug: "fuelivo",
    name: "Fuelivo",
    windowMeta: "fuelivo.de",
    color: "coral",
    glyph: "fuelivo",
    tags: ["live", "Web + iOS", "2026", "48 Rechenszenarien im Test"],
    stack: "FastAPI, PostgreSQL, React, SwiftUI, Stripe",
    links: [{ label: "fuelivo.de", href: "https://fuelivo.de" }],
    shot: {
      kind: "photo",
      src: fuelivoDesktop,
      alt: "Startseite von fuelivo.de mit dem Rechner für Kohlenhydrate pro Stunde",
    },
    checked: "2026-12-01",
  },
  {
    slug: "devblueprint",
    name: "DevBlueprint",
    windowMeta: "Kit",
    color: "blue",
    glyph: "devblueprint",
    tags: ["CLI + Templates", "2026", "18 Stack-Varianten"],
    stack: "Bash, Make, Markdown, Homebrew-Tap",
    links: [{ label: "GitHub", href: "https://github.com/spockey4711/DevBlueprint" }],
    shot: {
      kind: "dark",
      src: devblueprintLanding,
      alt: "Landingpage von DevBlueprint, dunkles Raster mit großer Überschrift",
    },
    checked: "2026-11-28",
  },
  {
    slug: "hockey-videoanalyse",
    name: "Hockey-Videoanalyse",
    windowMeta: "Web + Mac",
    color: "mint",
    glyph: "hockey",
    tags: ["Web + macOS + Pipeline", "2026", "30 bis 60 GB Video pro Spiel"],
    stack: "Next.js, Postgres, ffmpeg, Swift, Python (Doppelpfiff-Erkennung)",
    links: [{ label: "GitHub", href: "https://github.com/spockey4711/hockey-video-analysis" }],
    shot: null,
    checked: "2026-12-01",
  },
  {
    slug: "micro-pad",
    name: "micro-pad",
    windowMeta: "Hardware",
    color: "yellow",
    glyph: "micropad",
    tags: ["Platine, Gehäuse, Firmware", "2026"],
    stack: "Python (KiCad-API), Freerouting, QMK/Vial, Gehäuse aus Code",
    links: [],
    shot: {
      kind: "render",
      src: micropadHero,
      exploded: micropadExploded,
      alt: "Render des micro-pad: 14 Tasten, Drehregler und Joystick im schwarzen Gehäuse",
    },
    checked: "2026-11-28",
  },
  {
    // Work for the Institut der deutschen Wirtschaft: only the figures the IW has
    // cleared, never project, client, source or tool names or data examples.
    slug: "iw-patentdaten",
    name: "Patentdaten am IW",
    windowMeta: "IW Köln",
    color: "lilac",
    glyph: "patente",
    tags: ["Werkstudent", `seit ${job.since.year}`, "50.000 bis 300.000 Datensätze je Datei"],
    stack: "Python",
    links: [],
    shot: null,
    keywords: ["Institut der deutschen Wirtschaft", "Patente", "Matching", "Datenabgleich", "Automatisierung"],
    checked: "2026-12-01",
  },
];

export function getFeaturedProject(slug: string): FeaturedProject | undefined {
  return featuredProjects.find((p) => p.slug === slug);
}

/** Finder folders. "fertig" = live or finished and showable, "archiv" = older, finished things. */
export const FOLDERS = ["fertig", "archiv"] as const;
export type Folder = (typeof FOLDERS)[number];

export interface FinderEntry {
  name: string;
  stack: string;
  year: number;
  folder: Folder;
  /** Live site; marks the entry as "live". */
  live?: string;
  /** Repository or other public page. */
  repo?: string;
  /** Case study inside the OS. */
  caseStudy?: FeaturedSlug;
  /** Uni team project. */
  team?: boolean;
  /** Interactive demo on this domain (src/content/demos.ts). */
  demo?: DemoId;
  /** Extra search terms for "Wohin?" beyond the stack. Never shown. */
  keywords?: readonly string[];
}

/** Last check that the list is complete and every year is right (docs/QUALITAET.md, K5). */
export const finderEntriesChecked: CheckedOn = "2026-12-01";

export const finderEntries: readonly FinderEntry[] = [
  { name: "Fuelivo", stack: "FastAPI, React, SwiftUI", year: 2026, folder: "fertig", live: "https://fuelivo.de", caseStudy: "fuelivo" },
  { name: "Aurelian", stack: "SwiftUI", year: 2026, folder: "fertig", live: "https://aurelian.yannikwuenker.de" },
  { name: "Loreverge", stack: "Hono, React, Postgres, SwiftUI", year: 2026, folder: "fertig", live: "https://loreverge.yannikwuenker.de" },
  { name: "Musikarchiv", stack: "Vanilla JS, IndexedDB", year: 2026, folder: "fertig", live: "https://music.yannikwuenker.de/app/" },
  { name: "DevBlueprint", stack: "Bash, Make, Homebrew", year: 2026, folder: "fertig", repo: "https://github.com/spockey4711/DevBlueprint", caseStudy: "devblueprint" },
  { name: "Hockey-Videoanalyse", stack: "Next.js, ffmpeg, Python", year: 2026, folder: "fertig", repo: "https://github.com/spockey4711/hockey-video-analysis", caseStudy: "hockey-videoanalyse" },
  { name: "micro-pad", stack: "KiCad-API, QMK", year: 2026, folder: "fertig", caseStudy: "micro-pad" },
  { name: "Patentdaten am IW", stack: "Python", year: job.since.year, folder: "fertig", caseStudy: "iw-patentdaten" },
  { name: "Zimmer 3D", stack: "React, three.js", year: 2026, folder: "fertig", demo: "zimmer" },
  { name: "kicktipp-wm2026", stack: "Python, Elo + Poisson", year: 2026, folder: "fertig" },
  { name: "dartsanalyser", stack: "MediaPipe, OpenCV", year: 2026, folder: "archiv", repo: "https://github.com/spockey4711/dartsanalyser" },
  { name: "musicCaught", stack: "SwiftUI, Spotify", year: 2026, folder: "archiv", repo: "https://github.com/spockey4711/musicCaught" },
  { name: "trainingbuilder", stack: "Next.js, Neon", year: 2025, folder: "archiv", repo: "https://github.com/spockey4711/trainingbuilder" },
  { name: "firstapp", stack: "SwiftUI, SwiftData", year: 2025, folder: "archiv" },
];
