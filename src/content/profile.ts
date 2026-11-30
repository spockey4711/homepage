// Facts about Yannik (from his research notes, kept outside the repo). Prose lives in content/seiten/*.mdx.

import { site } from "@/config/site";

import { werkbankChip } from "./werkbank";
import type { ZeitId } from "./zeitmaschine";

export const chips: readonly {
  text: string;
  live?: boolean;
  /** Left out on the phone, where the clock chip above the name already says it. */
  desktopOnly?: boolean;
}[] = [
  { text: "Köln", desktopOnly: true },
  { text: "B.Sc. 10/2024 bis 2027" },
  { text: "IW seit 03/2025" },
  // Opens the workbench; the project is set in src/content/werkbank.ts.
  { text: werkbankChip, live: true },
];

export interface CvEntry {
  /** Its category in the Systembericht. */
  kind: "arbeit" | "ausbildung";
  when: string;
  what: string;
  detail?: string;
}

/** Current job, as data for the CV and the structured data (JSON-LD). */
export const job = {
  title: "Werkstudent",
  employer: "Institut der deutschen Wirtschaft",
} as const;

/** Current university, enrolled. */
export const university = {
  name: "Universität zu Köln",
  degree: `B.Sc. ${site.field}`,
} as const;

/** School, finished with the Abitur. */
export const school = { name: "Gymnasium Odenthal" } as const;

export const cv: readonly CvEntry[] = [
  {
    kind: "arbeit",
    when: "seit 03/2025",
    what: `${job.title}, ${job.employer}, ${site.city}`,
    detail: "Patentdatenbank, Matching, Python-Automatisierung",
  },
  {
    kind: "ausbildung",
    when: "seit 10/2024",
    what: `${university.degree}, ${university.name}`,
    detail: "voraussichtlich bis 10/2027",
  },
  {
    kind: "ausbildung",
    when: "2016 bis 2024",
    what: `${school.name}, Abitur`,
  },
];

export interface RaceResult {
  distance: string;
  time: string;
  place: string;
  year: string;
}

/** Race results from content/seiten/ueber-mich.mdx, as data for the Systembericht. */
export const raceResults: readonly RaceResult[] = [
  { distance: "Marathon", time: "3:55 h", place: "Köln", year: "2024" },
  { distance: "Halbmarathon", time: "1:38 h", place: "Köln", year: "2025" },
];

export interface Language {
  name: string;
  level: string;
}

/** Languages as in the CV (public/lebenslauf). */
export const languages: readonly Language[] = [
  { name: "Deutsch", level: "Muttersprache" },
  { name: "Englisch", level: "fließend" },
  { name: "Französisch", level: "Grundkenntnisse" },
];

export interface SportChip {
  name: string;
  /** Clay colour token without the --clay- prefix. */
  color: "coral" | "yellow" | "mint" | "blue";
}

export const sports: readonly SportChip[] = [
  { name: "Gym", color: "coral" },
  { name: "Laufen", color: "yellow" },
  { name: "Hockey", color: "mint" },
  { name: "Schwimmen", color: "blue" },
];

export interface TrashItem {
  name: string;
  meta: string;
  /** The version in the time machine ("Öffnen"). */
  zeit: ZeitId;
}

/** The trash can holds the earlier versions of this site, oldest first. */
export const trashItems: readonly TrashItem[] = [
  { name: "Webpage", meta: "Vanilla JS, 2025", zeit: "webpage" },
  { name: "Portfolio", meta: "Astro, 05/2026", zeit: "astro" },
  { name: "Portfolio2", meta: 'Next.js, 07/2026, "Pressroom"', zeit: "pressroom" },
  { name: "portfolio-garage", meta: "three.js, 09/2026", zeit: "garage" },
];
