// The Systembericht: the CV laid out like the system report of a desktop OS. Built only
// from facts already in src/content; a missing fact stays a "[...]" placeholder.

import { site } from "@/config/site";
import {
  cv,
  languages,
  raceResults,
  sports,
  type CvEntry,
} from "@/content/profile";
import { finderEntries, type FinderEntry } from "@/content/projects";

export interface SpecsSection {
  kind: "specs";
  title?: string;
  rows: readonly (readonly [label: string, value: string])[];
}

export interface TableSection {
  kind: "table";
  title?: string;
  columns: readonly string[];
  /** Columns aligned to the right (numbers). */
  numeric?: readonly number[];
  rows: readonly (readonly string[])[];
}

export type ReportSection = SpecsSection | TableSection;

export const REPORT_GROUPS = ["Lebenslauf", "Hardware", "Software"] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export interface ReportCategory {
  id: string;
  label: string;
  group: ReportGroup;
  sections: readonly ReportSection[];
}

/** An empty cell, like the dash of a native report. */
export const EMPTY = "-";

function cvTable(kind: CvEntry["kind"], what: string): TableSection {
  return {
    kind: "table",
    columns: ["Zeitraum", what, "Details"],
    rows: cv
      .filter((e) => e.kind === kind)
      .map((e) => [e.when, e.what, e.detail ?? EMPTY]),
  };
}

/** Running entries ("seit ...") of one kind. */
function current(kind: CvEntry["kind"]) {
  return cv.filter((e) => e.kind === kind && e.when.startsWith("seit"));
}

export interface ToolUse {
  name: string;
  projects: readonly string[];
}

/** Every tool named in a project's stack, most used first, then by name. */
export function toolUsage(entries: readonly FinderEntry[]): ToolUse[] {
  const byTool = new Map<string, string[]>();
  for (const e of entries) {
    for (const raw of e.stack.split(",")) {
      const name = raw.trim();
      if (!name) continue;
      const list = byTool.get(name) ?? [];
      if (!list.includes(e.name)) list.push(e.name);
      byTool.set(name, list);
    }
  }
  return [...byTool]
    .map(([name, projects]) => ({ name, projects }))
    .sort(
      (a, b) =>
        b.projects.length - a.projects.length ||
        a.name.localeCompare(b.name, "de", { sensitivity: "base" }),
    );
}

export function buildReport(): readonly ReportCategory[] {
  const tools = toolUsage(finderEntries);
  const join = (items: readonly { what: string }[]) =>
    items.length ? items.map((e) => e.what).join("; ") : EMPTY;
  return [
    {
      id: "uebersicht",
      label: "Übersicht",
      group: "Lebenslauf",
      sections: [
        {
          kind: "specs",
          rows: [
            ["Name", site.owner],
            ["Standort", site.city],
            ["Arbeit", join(current("arbeit"))],
            ["Studium", join(current("ausbildung"))],
            ["Sport", sports.map((s) => s.name).join(", ")],
            ["Programme", String(finderEntries.length)],
            ["Werkzeuge", String(tools.length)],
          ],
        },
      ],
    },
    {
      id: "ausbildung",
      label: "Ausbildung",
      group: "Lebenslauf",
      sections: [cvTable("ausbildung", "Abschluss")],
    },
    {
      id: "arbeit",
      label: "Arbeit",
      group: "Lebenslauf",
      sections: [cvTable("arbeit", "Stelle")],
    },
    {
      id: "sprachen",
      label: "Sprachen",
      group: "Lebenslauf",
      sections: [
        {
          kind: "table",
          columns: ["Sprache", "Niveau"],
          rows: languages.map((l) => [l.name, l.level]),
        },
      ],
    },
    {
      id: "sport",
      label: "Sport",
      group: "Hardware",
      sections: [
        {
          kind: "table",
          title: "Wettkämpfe",
          columns: ["Strecke", "Zeit", "Ort", "Jahr"],
          numeric: [1],
          rows: raceResults.map((r) => [r.distance, r.time, r.place, r.year]),
        },
        {
          kind: "table",
          title: "Disziplinen",
          columns: ["Disziplin"],
          rows: sports.map((s) => [s.name]),
        },
      ],
    },
    {
      id: "werkzeuge",
      label: "Werkzeuge",
      group: "Software",
      sections: [
        {
          kind: "table",
          columns: ["Werkzeug", "Projekte", "Anzahl"],
          numeric: [2],
          rows: tools.map((t) => [
            t.name,
            t.projects.join(", "),
            String(t.projects.length),
          ]),
        },
      ],
    },
    {
      id: "programme",
      label: "Programme",
      group: "Software",
      sections: [
        {
          kind: "table",
          columns: ["Name", "Jahr", "Stack", "Ordner"],
          numeric: [1],
          rows: finderEntries.map((e) => [
            e.name,
            String(e.year),
            e.stack,
            e.folder,
          ]),
        },
      ],
    },
  ];
}

/**
 * Number of table rows a category lists, shown beside its heading; 0 for a category of
 * key-value specs only, which lists no entries.
 */
export function entryCount(category: ReportCategory): number {
  return category.sections.reduce(
    (n, s) => n + (s.kind === "table" ? s.rows.length : 0),
    0,
  );
}

/**
 * The index a key moves the selection of a list of `count` items to, or null when the
 * key does nothing. Both arrow axes work: the list is a column on the desktop and a
 * row on the phone.
 */
export function moveSelection(
  key: string,
  index: number,
  count: number,
): number | null {
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return Math.min(count - 1, index + 1);
    case "ArrowUp":
    case "ArrowLeft":
      return Math.max(0, index - 1);
    case "Home":
    case "PageUp":
      return 0;
    case "End":
    case "PageDown":
      return count - 1;
    default:
      return null;
  }
}

/**
 * Type-ahead like a native list: the next label after `index` that starts with
 * `typed`, wrapping around; null if none does.
 */
export function typeAhead(
  labels: readonly string[],
  index: number,
  typed: string,
): number | null {
  const q = typed.toLocaleLowerCase("de");
  if (!q) return null;
  // A repeated letter cycles through the matches; a longer prefix may stay put.
  const start = q.length > 1 ? index : index + 1;
  for (let i = 0; i < labels.length; i++) {
    const at = (start + i) % labels.length;
    if (labels[at]!.toLocaleLowerCase("de").startsWith(q)) return at;
  }
  return null;
}
