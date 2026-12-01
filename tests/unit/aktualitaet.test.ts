import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { proseFacts } from "@/content/aktualitaet";
import { job, university } from "@/content/profile";
import { featuredProjects, finderEntries } from "@/content/projects";
import { werkbank } from "@/content/werkbank";
import {
  type CheckedOn,
  compareMonths,
  daysSince,
  formatMonthYear,
  isDue,
  isInFuture,
  MAX_UNCHECKED_DAYS,
  monthOf,
  parseCheckedOn,
} from "@/lib/content/freshness";
import { parseCaseStudy } from "@/lib/content/mdx";

import { checks } from "../aktualitaet/checks";

// K5 (docs/QUALITAET.md), the consistency half that runs on every push: every
// time-bound fact carries a check day that is not in the future, every quoted statement
// is still in its text, and computed facts match today. Whether a check is older than
// MAX_UNCHECKED_DAYS is the weekly due check's business (tests/aktualitaet), so a due
// date never blocks a pull request.

const ROOT = process.cwd();
const today = new Date();
const thisMonth = monthOf(today);

function read(file: string): string {
  return fs.readFileSync(path.join(ROOT, "content", file), "utf8");
}

function caseStudy(slug: string) {
  const file = `projekte/${slug}.mdx`;
  return parseCaseStudy(read(file), file);
}

describe("freshness helpers", () => {
  it("counts whole days from the check to today", () => {
    expect(daysSince("2026-12-01", new Date("2026-12-01T23:30:00Z"))).toBe(0);
    expect(daysSince("2026-11-30", new Date("2026-12-01T00:10:00Z"))).toBe(1);
    expect(daysSince("2026-03-01", new Date("2026-03-31T12:00:00Z"))).toBe(30);
  });

  it("is due after MAX_UNCHECKED_DAYS", () => {
    const checked: CheckedOn = "2026-09-01";
    const limit = new Date(
      parseCheckedOn(checked) + MAX_UNCHECKED_DAYS * 86_400_000,
    );
    expect(isDue(checked, limit)).toBe(false);
    expect(isDue(checked, new Date(limit.getTime() + 86_400_000))).toBe(true);
  });

  it("tells days in the future", () => {
    expect(isInFuture("2026-09-02", new Date("2026-09-01T12:00:00Z"))).toBe(
      true,
    );
    expect(isInFuture("2026-09-01", new Date("2026-09-01T23:30:00Z"))).toBe(
      false,
    );
  });

  it("rejects days that do not exist", () => {
    expect(() => parseCheckedOn("2026-02-30")).toThrow();
    expect(() => parseCheckedOn("2026-2-3")).toThrow();
  });

  it("formats and compares months", () => {
    expect(formatMonthYear({ year: 2025, month: 3 })).toBe("03/2025");
    expect(
      compareMonths({ year: 2025, month: 12 }, { year: 2026, month: 1 }),
    ).toBeLessThan(0);
    expect(
      compareMonths({ year: 2026, month: 1 }, { year: 2026, month: 1 }),
    ).toBe(0);
  });
});

describe("K5: time-bound facts are consistent", () => {
  it("every time-bound fact has a check day", () => {
    const missing = checks.filter(([, c]) => c === undefined).map(([l]) => l);
    expect(missing).toEqual([]);
  });

  it("no check day lies in the future", () => {
    const future = checks
      .filter(([, c]) => c !== undefined && isInFuture(c, today))
      .map(([label, c]) => `${label}: checked ${c}`);
    expect(future).toEqual([]);
  });

  it("every quoted statement is still in its text", () => {
    const gone = proseFacts
      .filter((f) => !read(f.file).includes(f.quote))
      .map((f) => `${f.file}: "${f.quote}"`);
    expect(gone).toEqual([]);
  });
});

describe("K5: computed facts match today", () => {
  it("running entries did not start in the future", () => {
    for (const since of [job.since, university.since]) {
      expect(compareMonths(since, thisMonth)).toBeLessThanOrEqual(0);
    }
  });

  it("the expected graduation has not passed", () => {
    expect(
      compareMonths(university.expectedEnd, thisMonth),
    ).toBeGreaterThanOrEqual(0);
  });

  it("no project year lies in the future", () => {
    const years = [
      ...finderEntries.map((e) => e.year),
      ...featuredProjects.flatMap((p) =>
        p.tags.flatMap((t) =>
          [...t.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1])),
        ),
      ),
    ];
    expect(years.filter((y) => y > thisMonth.year)).toEqual([]);
  });

  it("case study periods do not end or start in the future", () => {
    for (const p of featuredProjects) {
      const { meta } = caseStudy(p.slug);
      for (const [, month, year] of meta.zeitraum.matchAll(
        /\b(\d{2})\/(\d{4})\b/g,
      )) {
        const at = { year: Number(year), month: Number(month) };
        expect(
          compareMonths(at, thisMonth),
          `${p.slug}: ${meta.zeitraum}`,
        ).toBeLessThanOrEqual(0);
      }
    }
  });

  it("the IW case study says the same start as the CV", () => {
    const { meta } = caseStudy("iw-patentdaten");
    expect(meta.zeitraum).toBe(`seit ${formatMonthYear(job.since)}`);
    const monthName = new Intl.DateTimeFormat("de-DE", {
      month: "long",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(job.since.year, job.since.month - 1, 1)));
    expect(read("projekte/iw-patentdaten.mdx")).toContain(
      `seit ${monthName} ${job.since.year}`,
    );
  });

  it('"bestellt ist es noch nicht" matches the workbench', () => {
    const teaser = caseStudy("micro-pad").meta.teaser;
    const ordered = werkbank.stations.find((s) => s.label === "Bestellt");
    expect(werkbank.caseStudy).toBe("micro-pad");
    expect(ordered?.done).toBe(false);
    expect(teaser).toContain("bestellt ist es noch nicht");
  });

  it('"über 200 Browser-Tests" holds', () => {
    const dir = path.join(ROOT, "tests/e2e");
    const count = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".spec.ts"))
      .reduce(
        (n, f) =>
          n +
          (fs.readFileSync(path.join(dir, f), "utf8").match(/^\s*test\(/gm)
            ?.length ?? 0),
        0,
      );
    expect(count).toBeGreaterThan(200);
  });
});
