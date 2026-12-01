// The workbench behind the live chip "baut gerade: ...": what Yannik is building right
// now, station by station. Change the project here and the chip and the bench follow.
// Labels are short facts; every sentence is Yannik's.

import type { CheckedOn } from "@/lib/content/freshness";

/** The objects that can lie on the bench, drawn from above (src/components/werkbank/objects.tsx). */
export const STATION_OBJECTS = [
  "platine",
  "gehaeuse",
  "teile",
  "lupe",
  "paket",
  "spule",
  "loetkolben",
  "chip",
] as const;
export type StationObject = (typeof STATION_OBJECTS)[number];

export interface Station {
  /** Short label under the object, a few words. */
  label: string;
  object: StationObject;
  /** Done stations lie finished on the bench; the first open one is the current one. */
  done: boolean;
}

export interface WerkbankProject {
  /** As in the chip: "baut gerade: <name>". */
  name: string;
  /** Slug of the case study, if there is one. */
  caseStudy?: string;
  /**
   * Public GitHub repo as "owner/name". Its latest commits lie on the bench as notes,
   * fetched on the server and cached (src/lib/werkbank/commits.ts). Without one the
   * bench says so instead.
   */
  repo?: string;
  /** One sentence by Yannik about the current station. */
  now: string;
  /** One sentence by Yannik for when there is no public repo (yet). */
  noRepo: string;
  stations: readonly Station[];
  /** Last check that this is still the project and the stations are right (docs/QUALITAET.md, K5). */
  checked: CheckedOn;
}

export const werkbank: WerkbankProject = {
  name: "micro-pad",
  caseStudy: "micro-pad",
  now: "Gerade prüfe ich, ob wirklich alles passt, damit die erste Bestellung auch die letzte ist.",
  noRepo:
    "Noch ist alles Entwurf, ein öffentliches Repo gibt es, wenn die erste Platine läuft.",
  stations: [
    { label: "Platine generiert", object: "platine", done: true },
    { label: "Gehäuse generiert", object: "gehaeuse", done: true },
    { label: "Teile rausgesucht", object: "teile", done: true },
    { label: "Geprüft", object: "lupe", done: false },
    { label: "Bestellt", object: "paket", done: false },
    { label: "Gehäuse gedruckt", object: "spule", done: false },
    { label: "Gelötet", object: "loetkolben", done: false },
    { label: "Firmware drauf", object: "chip", done: false },
  ],
  checked: "2026-11-30",
};

export type StationState = "done" | "now" | "open";

/** State of every station: done ones, then the current one (the first open), then open ones. */
export function stationStates(
  stations: readonly Station[],
): readonly StationState[] {
  const current = stations.findIndex((s) => !s.done);
  return stations.map((s, i) =>
    s.done ? "done" : i === current ? "now" : "open",
  );
}

/** Text of the live chip. */
export const werkbankChip = `baut gerade: ${werkbank.name}`;
