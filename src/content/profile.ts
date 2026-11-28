// Facts about Yannik (from docs/research/01-profil.md). Prose lives in content/seiten/*.mdx.

import type { ZeitId } from "./zeitmaschine";

export const facts =
  "Wirtschaftsinformatik an der Uni Köln. Werkstudent am Institut der deutschen Wirtschaft.";

export const chips: readonly { text: string; live?: boolean }[] = [
  { text: "Köln" },
  { text: "B.Sc. 10/2024 bis 2027" },
  { text: "IW seit 03/2025" },
  { text: "baut gerade: Fuelivo", live: true },
];

export interface CvEntry {
  when: string;
  what: string;
  detail?: string;
}

export const cv: readonly CvEntry[] = [
  {
    when: "seit 03/2025",
    what: "Werkstudent, Institut der deutschen Wirtschaft, Köln",
    detail: "Patentdatenbank, Matching, Python-Automatisierung",
  },
  {
    when: "seit 10/2024",
    what: "B.Sc. Wirtschaftsinformatik, Universität zu Köln",
    detail: "voraussichtlich bis 10/2027",
  },
  { when: "2020 bis 2024", what: "Zusteller, Bergisches Handelsblatt" },
  { when: "2016 bis 2024", what: "Gymnasium Odenthal, Abitur" },
];

export interface SportChip {
  name: string;
  /** Clay colour token without the --clay- prefix. */
  color: "coral" | "yellow" | "mint" | "blue" | "sand";
  paused?: boolean;
}

export const sports: readonly SportChip[] = [
  { name: "Gym", color: "coral" },
  { name: "Laufen", color: "yellow" },
  { name: "Hockey", color: "mint" },
  { name: "Schwimmen", color: "blue" },
  { name: "Rad", color: "sand", paused: true },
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
