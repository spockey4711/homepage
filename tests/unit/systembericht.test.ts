import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { cvPdf, site } from "@/config/site";
import { cv, sports } from "@/content/profile";
import { finderEntries } from "@/content/projects";
import { isPlaceholder } from "@/lib/content/placeholder";
import {
  buildReport,
  entryCount,
  moveSelection,
  REPORT_GROUPS,
  toolUsage,
  typeAhead,
  type ReportCategory,
} from "@/lib/systembericht/report";

const report = buildReport();
const byId = (id: string) => report.find((c) => c.id === id)!;

function cells(c: ReportCategory): string[] {
  return c.sections.flatMap((s) =>
    s.kind === "specs" ? s.rows.flat() : [...s.columns, ...s.rows.flat()],
  );
}

describe("Systembericht", () => {
  it("lists the categories in group order, each once", () => {
    expect(report.map((c) => c.label)).toEqual([
      "Übersicht",
      "Ausbildung",
      "Arbeit",
      "Sprachen",
      "Sport",
      "Werkzeuge",
      "Programme",
    ]);
    const groups = report.map((c) => REPORT_GROUPS.indexOf(c.group));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
    expect(new Set(report.map((c) => c.id)).size).toBe(report.length);
  });

  it("takes education and work straight from the CV", () => {
    const rows = (id: string) =>
      byId(id).sections.flatMap((s) => (s.kind === "table" ? s.rows : []));
    expect(rows("arbeit")).toEqual(
      cv
        .filter((e) => e.kind === "arbeit")
        .map((e) => [e.when, e.what, e.detail ?? "-"]),
    );
    expect(rows("ausbildung").map((r) => r[1])).toEqual([
      "B.Sc. Wirtschaftsinformatik, Universität zu Köln",
      "Gymnasium Odenthal, Abitur",
    ]);
  });

  it("shows both races and the languages from the CV, no placeholders", () => {
    const sport = cells(byId("sport"));
    expect(sport).toEqual(
      expect.arrayContaining(["Marathon", "3:55 h", "Köln", "2024"]),
    );
    expect(sport).toEqual(
      expect.arrayContaining(["Halbmarathon", "1:38 h", "2025"]),
    );
    for (const s of sports) expect(sport).toContain(s.name);
    const sprachen = byId("sprachen").sections[0]!;
    expect(sprachen.kind).toBe("table");
    expect(cells(byId("sprachen"))).toEqual(
      expect.arrayContaining(["Deutsch", "Muttersprache", "Englisch"]),
    );
    expect(sprachen.rows.flat().some(isPlaceholder)).toBe(false);
  });

  it("names the owner and counts programs and tools in the overview", () => {
    const rows = Object.fromEntries(
      byId("uebersicht").sections.flatMap((s) =>
        s.kind === "specs" ? s.rows : [],
      ),
    );
    expect(rows.Name).toBe(site.owner);
    expect(rows.Programme).toBe(String(finderEntries.length));
    expect(rows.Werkzeuge).toBe(String(toolUsage(finderEntries).length));
    expect(entryCount(byId("programme"))).toBe(finderEntries.length);
    expect(entryCount(byId("uebersicht"))).toBe(0);
  });

  it("has no dashes or emoji in any cell", () => {
    for (const c of report)
      for (const text of [c.label, ...cells(c)]) {
        expect(text).not.toMatch(/[–—]/);
        expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      }
  });

  it("saves a CV PDF that exists", () => {
    expect(fs.existsSync(path.join(process.cwd(), "public", cvPdf.de))).toBe(
      true,
    );
  });
});

describe("toolUsage", () => {
  it("counts each tool once per project, most used first", () => {
    const tools = toolUsage([
      { name: "A", stack: "Python, React", year: 2026, folder: "fertig" },
      { name: "B", stack: "React, Python", year: 2026, folder: "fertig" },
      { name: "C", stack: "Bash, React", year: 2025, folder: "archiv" },
    ]);
    expect(tools).toEqual([
      { name: "React", projects: ["A", "B", "C"] },
      { name: "Python", projects: ["A", "B"] },
      { name: "Bash", projects: ["C"] },
    ]);
  });
});

describe("moveSelection", () => {
  it("moves along both axes and stops at the ends", () => {
    expect(moveSelection("ArrowDown", 0, 3)).toBe(1);
    expect(moveSelection("ArrowRight", 2, 3)).toBe(2);
    expect(moveSelection("ArrowUp", 0, 3)).toBe(0);
    expect(moveSelection("ArrowLeft", 2, 3)).toBe(1);
    expect(moveSelection("Home", 2, 3)).toBe(0);
    expect(moveSelection("End", 0, 3)).toBe(2);
    expect(moveSelection("Enter", 1, 3)).toBeNull();
  });
});

describe("typeAhead", () => {
  const labels = ["Übersicht", "Ausbildung", "Arbeit", "Sprachen", "Sport"];
  it("jumps to the next match and cycles on a repeated letter", () => {
    expect(typeAhead(labels, 0, "a")).toBe(1);
    expect(typeAhead(labels, 1, "a")).toBe(2);
    expect(typeAhead(labels, 2, "a")).toBe(1);
    expect(typeAhead(labels, 0, "ü")).toBe(0);
  });
  it("narrows with a longer prefix and ignores case", () => {
    expect(typeAhead(labels, 3, "SPO")).toBe(4);
    expect(typeAhead(labels, 3, "sp")).toBe(3);
    expect(typeAhead(labels, 0, "x")).toBeNull();
  });
});
