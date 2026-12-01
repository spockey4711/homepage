// Time-bound statements in Yannik's texts (content/*.mdx), with the day each was last
// checked (docs/QUALITAET.md, K5). The texts stay untouched; each entry quotes its
// statement word for word, so tests/unit/aktualitaet.test.ts notices when the text
// changes and the entry has to follow. Time-bound facts in src/content/*.ts carry their
// `checked` day right beside them instead. Nothing here is ever shown.

import type { CheckedOn } from "@/lib/content/freshness";

export interface ProseFact {
  /** Path below content/. */
  file: string;
  /** The statement, copied exactly from the file. */
  quote: string;
  checked: CheckedOn;
}

export const proseFacts: readonly ProseFact[] = [
  {
    file: "seiten/ueber-mich.mdx",
    quote:
      "Ich studiere an der Uni Köln und arbeite als Werkstudent beim Institut der deutschen Wirtschaft.",
    checked: "2026-11-28",
  },
  {
    file: "seiten/ueber-mich.mdx",
    quote: "jetzt müssen nur noch wenige tausend von Hand kontrolliert werden",
    checked: "2026-11-28",
  },
  {
    // The count is also checked against tests/e2e on every run.
    file: "seiten/ueber-mich.mdx",
    quote: "Bei dieser Seite laufen bei jedem Push über 200 Browser-Tests auf Desktop und Handy.",
    checked: "2026-12-01",
  },
  {
    file: "seiten/ueber-mich.mdx",
    quote: "neu entdeckt habe ich das Schwimmen",
    checked: "2026-11-28",
  },
  {
    file: "seiten/ueber-mich.mdx",
    quote: "mein schnellster Halbmarathon auch in Köln in 1:38",
    checked: "2026-11-28",
  },
  {
    file: "seiten/kontakt.mdx",
    quote:
      "Ich suche Projekte, Leute, die ähnlich drauf sind, und vielleicht ein Startup, das ich mitgründe.",
    checked: "2026-11-28",
  },
  {
    file: "projekte/iw-patentdaten.mdx",
    quote: "Als Werkstudent am IW gleiche ich große Datensätze rund um Patente mit Python ab.",
    checked: "2026-12-01",
  },
  {
    // The date is also checked against `job.since` in src/content/profile.ts.
    file: "projekte/iw-patentdaten.mdx",
    quote: "Ich bin seit März 2025 Werkstudent am Institut der deutschen Wirtschaft in Köln.",
    checked: "2026-12-01",
  },
  {
    // Also checked against the station "Bestellt" in src/content/werkbank.ts.
    file: "projekte/micro-pad.mdx",
    quote: "bestellt ist es noch nicht",
    checked: "2026-11-28",
  },
  {
    file: "projekte/micro-pad.mdx",
    quote: "Außerdem gab es das damals nur als Pre-Order, verschickt wurde erst im Januar",
    checked: "2026-12-01",
  },
  {
    file: "projekte/micro-pad.mdx",
    quote: "ca. 80 bis 120 € statt 200 €",
    checked: "2026-12-01",
  },
  {
    file: "projekte/micro-pad.mdx",
    quote: 'zeitraum: "2026"',
    checked: "2026-11-28",
  },
  {
    file: "projekte/fuelivo.mdx",
    quote: "48 Rechenszenarien fest im Test",
    checked: "2026-12-01",
  },
  {
    file: "projekte/fuelivo.mdx",
    quote: "Fuelivo ist fertig und läuft auf fuelivo.de.",
    checked: "2026-12-01",
  },
  {
    file: "projekte/devblueprint.mdx",
    quote: "Gerüst für 4 meiner Projekte",
    checked: "2026-12-01",
  },
  {
    file: "projekte/devblueprint.mdx",
    quote: "18 Stack-Varianten",
    checked: "2026-11-28",
  },
];
