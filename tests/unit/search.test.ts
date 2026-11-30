import { describe, expect, it } from "vitest";

import { dockItems } from "@/config/navigation";
import { featuredProjects, finderEntries } from "@/content/projects";
import { buildWohinIndex } from "@/lib/search/build-index";
import { fold, searchWohin, tokenize } from "@/lib/search/match";
import { WOHIN_KINDS, type WohinEntry } from "@/lib/search/types";

const index = buildWohinIndex();

function labels(query: string, from: readonly WohinEntry[] = index) {
  return searchWohin(from, query).map((h) => h.entry.label);
}

function marked(query: string, from: readonly WohinEntry[] = index) {
  return searchWohin(from, query).map(({ entry, marks }) =>
    marks.map(([a, b]) => entry.label.slice(a, b)),
  );
}

function entry(label: string, keywords: string[] = []): WohinEntry {
  return {
    id: label,
    kind: "file",
    label,
    keywords,
    action: { type: "finder", folder: "fertig" },
  };
}

describe("Wohin index", () => {
  it("has unique ids and is grouped in panel order", () => {
    const ids = index.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = index.map((e) => WOHIN_KINDS.indexOf(e.kind));
    expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
  });

  it("lists every section, main project, program and legal page once", () => {
    const of = (kind: WohinEntry["kind"]) =>
      index.filter((e) => e.kind === kind).map((e) => e.label);
    expect(of("section")).toEqual(dockItems.map((d) => d.label));
    expect(of("project")).toEqual(featuredProjects.map((p) => p.name));
    expect(of("program")).toEqual([
      "Papierkorb",
      "Zeitmaschine",
      "Blog",
      "Über ywOS",
      "Benutzer wechseln",
      "Tastenbelegung",
      "Bedienungshilfen",
    ]);
    expect(of("legal")).toEqual(["Impressum", "Datenschutz"]);
  });

  it("finds the CV and opens the German PDF", () => {
    expect(labels("lebenslauf")[0]).toBe("Lebenslauf");
    expect(labels("cv")).toContain("Lebenslauf");
    const cv = index.find((e) => e.kind === "document");
    expect(cv?.action).toEqual({
      type: "document",
      href: "/lebenslauf/Lebenslauf-Yannik-Wuenker.pdf",
    });
  });

  it("leads to the time machine page, not a window", () => {
    const zm = index.find((e) => e.label === "Zeitmaschine");
    expect(zm?.action).toEqual({ type: "page", href: "/zeitmaschine" });
    expect(zm?.glyph).toBe("browser");
  });

  it("covers all Finder entries; duplicates of main projects open the case study, demos their page", () => {
    for (const f of finderEntries) {
      const hits = index.filter((e) => e.label === f.name);
      expect(hits, f.name).toHaveLength(1);
      const action = hits[0]!.action;
      if (f.caseStudy) {
        expect(action).toEqual({ type: "caseStudy", slug: f.caseStudy });
      } else if (f.demo) {
        expect(action).toEqual({ type: "page", href: `/demos/${f.demo}` });
      } else if (f.live ?? f.repo) {
        expect(action).toEqual({ type: "external", href: f.live ?? f.repo });
      } else {
        expect(action).toEqual({ type: "finder", folder: f.folder });
      }
    }
  });

  it("takes keywords from stack, tags and folder", () => {
    expect(labels("swiftui")).toEqual(
      expect.arrayContaining(["Fuelivo", "Aurelian", "firstapp"]),
    );
    expect(labels("kicad")).toEqual(["micro-pad"]);
    expect(labels("tastenbelegung")).toEqual(["Tastenbelegung"]);
    expect(labels("micro-pad")).toContain("Tastenbelegung");
    expect(labels("archiv")).toContain("dartsanalyser");
    expect(labels("portfolio-garage")).toEqual(["Papierkorb"]);
    expect(labels("pressroom")).toEqual(["Zeitmaschine"]);
    expect(labels("wünkernel")).toEqual(["Über ywOS"]);
    expect(labels("linkedin")).toEqual(["Kontakt"]);
  });
});

describe("fold and tokenize", () => {
  it("lower-cases and drops diacritics, keeping the source positions", () => {
    expect(fold("Über")).toEqual({ text: "uber", source: [0, 1, 2, 3] });
    // Decomposed input: the combining mark folds to nothing.
    expect(fold("Über")).toEqual({ text: "uber", source: [0, 2, 3, 4] });
    // "İ" lower-cases to "i" plus a combining dot, which is dropped too.
    expect(fold("İx")).toEqual({ text: "ix", source: [0, 1] });
    // A character outside the BMP is two UTF-16 units.
    expect(fold("𝔄x")).toEqual({ text: "𝔄x", source: [0, 0, 2] });
  });

  it("splits on any whitespace and ignores blanks", () => {
    expect(tokenize("  Hockey\tVIDEO \n")).toEqual(["hockey", "video"]);
    expect(tokenize("   ")).toEqual([]);
  });
});

describe("searchWohin", () => {
  it("finds nothing for a blank query or an unknown word", () => {
    expect(searchWohin(index, "")).toEqual([]);
    expect(searchWohin(index, "  ")).toEqual([]);
    expect(searchWohin(index, "xylophon")).toEqual([]);
  });

  it("ignores case and diacritics", () => {
    expect(labels("uber")).toEqual(["Über mich", "Über ywOS"]);
    expect(labels("ÜBER MI")).toEqual(["Über mich"]);
    expect(labels("fuel")[0]).toBe("Fuelivo");
  });

  it("needs every token, in any order", () => {
    expect(labels("video hockey")).toEqual(["Hockey-Videoanalyse"]);
    expect(labels("hockey xylophon")).toEqual([]);
  });

  it("ranks name start before name contains before keyword, then index order", () => {
    const list = [
      entry("Ablage", ["Ordner"]),
      entry("Ordnerliste"),
      entry("Neuer Ordner"),
      entry("Ordner"),
    ];
    expect(labels("ordner", list)).toEqual([
      "Ordnerliste",
      "Ordner",
      "Neuer Ordner",
      "Ablage",
    ]);
  });

  it("ranks a match that needs a keyword last even if the name starts with a token", () => {
    const list = [entry("React-Kurs"), entry("Reaktor", ["React"])];
    expect(labels("rea kurs", list)).toEqual(["React-Kurs"]);
    expect(labels("rea act", list)).toEqual(["React-Kurs", "Reaktor"]);
    expect(labels("rea react", list)).toEqual(["React-Kurs", "Reaktor"]);
  });

  it("marks the matched parts of the label, merged and in order", () => {
    expect(marked("video hockey")).toEqual([["Hockey", "Video"]]);
    expect(marked("hock hockey")).toEqual([["Hockey"]]);
    expect(marked("hock ey")).toEqual([["Hockey"]]);
    expect(marked("uber mi")).toEqual([["Über", "mi"]]);
    // Keyword-only tokens mark nothing in the label.
    expect(marked("kicad")).toEqual([[]]);
  });

  it("maps marks back to the original characters", () => {
    expect(marked("uber", [entry("Über")])).toEqual([["Über"]]);
    expect(marked("u", [entry("xÜ")])).toEqual([["Ü"]]);
    expect(marked("i", [entry("İx")])).toEqual([["İ"]]);
    expect(marked("𝔄", [entry("𝔄x")])).toEqual([["𝔄"]]);
    expect(marked("x", [entry("𝔄x")])).toEqual([["x"]]);
  });
});
