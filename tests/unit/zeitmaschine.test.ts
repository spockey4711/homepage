import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { urlCut } from "@/components/zeitmaschine/ZeitParts";
import { garageUrl, site } from "@/config/site";
import { trashItems } from "@/content/profile";
import {
  ZEIT_IDS,
  getZeitVersion,
  zeitHref,
  zeitLabel,
  zeitVersions,
} from "@/content/zeitmaschine";

const ROOT = process.cwd();

/** Width and height from the "ispe" box of an AVIF file. */
function avifSize(file: string): [number, number] {
  const buf = fs.readFileSync(file);
  const at = buf.indexOf("ispe");
  expect(at, file).toBeGreaterThan(0);
  return [buf.readUInt32BE(at + 8), buf.readUInt32BE(at + 12)];
}

describe("time machine", () => {
  it("lists the versions oldest first, once each, ending with today", () => {
    expect(zeitVersions.map((v) => v.id)).toEqual([...ZEIT_IDS]);
    expect(zeitVersions.map(zeitLabel)).toEqual([
      "2001",
      "2025 · Webpage",
      "2026 · Portfolio (Astro)",
      "2026 · Pressroom",
      "2026 · Garage",
      `heute · ${site.osName}`,
    ]);
    expect(zeitVersions.filter((v) => v.here).map((v) => v.id)).toEqual([
      "ywos",
    ]);
  });

  it("marks 2001 as a joke: Yannik was born in 2006", () => {
    const v = getZeitVersion("2001")!;
    expect(v.facts).toContain(`ich war damals minus ${2006 - 2001}`);
    expect(v.page).toBe("/2001");
  });

  it("says the Astro portfolio was dropped after a day", () => {
    expect(getZeitVersion("astro")!.facts).toContain("nach 1 Tag abgebrochen");
  });

  it("has Yannik's line for every version, no placeholder left", () => {
    for (const v of zeitVersions) {
      expect(v.line, v.id).not.toBe("");
      expect(v.line, v.id).not.toMatch(/^\[.*\]$/);
    }
  });

  it("opens only the garage live, in a new tab of its own domain", () => {
    expect(zeitVersions.filter((v) => v.live).map((v) => v.live)).toEqual([
      garageUrl,
    ]);
  });

  it("has screenshots on disk with the stated sizes", () => {
    for (const v of zeitVersions) {
      if (!v.shot) continue;
      for (const s of [v.shot.desktop, v.shot.mobile]) {
        expect(s.src, v.id).toMatch(/^\/zeitmaschine\/[\w-]+\.avif$/);
        const file = path.join(ROOT, "public", s.src);
        expect(avifSize(file), s.src).toEqual([s.width, s.height]);
        // Optimised: well under half a megabyte each.
        expect(fs.statSync(file).size, s.src).toBeLessThan(400_000);
      }
      expect(v.shot.desktop.width, v.id).toBe(1440);
      expect(v.shot.mobile.width, v.id).toBe(780);
    }
  });

  it("links the first version at /zeitmaschine, the others below it", () => {
    expect(zeitHref("2001")).toBe("/zeitmaschine");
    expect(zeitHref("garage")).toBe("/zeitmaschine/garage");
  });

  it("opens every old portfolio in the trash at its own version", () => {
    const zeit = trashItems.map((t) => t.zeit);
    expect(new Set(zeit).size).toBe(zeit.length);
    for (const t of trashItems) {
      const v = getZeitVersion(t.zeit);
      expect(v, t.name).toBeDefined();
      expect(v!.here, t.name).toBeFalsy();
    }
    expect(Object.fromEntries(trashItems.map((t) => [t.name, t.zeit]))).toEqual(
      {
        Webpage: "webpage",
        Portfolio: "astro",
        Portfolio2: "pressroom",
        "portfolio-garage": "garage",
      },
    );
  });
});

describe("the address bar (HOME-140)", () => {
  const split = (url: string): [string, string] => [
    url.slice(0, urlCut(url)),
    url.slice(urlCut(url)),
  ];

  it("shortens an address before its top-level domain or port", () => {
    expect(split("https://garage.yannikwuenker.de/")).toEqual([
      "https://garage.yannikwuenker",
      ".de/",
    ]);
    expect(split("http://localhost:4321/")).toEqual([
      "http://localhost",
      ":4321/",
    ]);
    expect(split("https://example.org")).toEqual(["https://example", ".org"]);
  });

  it("keeps every version's address in one piece", () => {
    for (const v of zeitVersions) {
      const [start, end] = split(v.url);
      expect(start + end).toBe(v.url);
      expect(start.length, v.url).toBeGreaterThan("https://".length);
    }
  });
});
