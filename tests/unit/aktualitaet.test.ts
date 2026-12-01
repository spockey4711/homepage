import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { cvPdfChecked } from "@/config/site";
import { proseFacts } from "@/content/aktualitaet";
import { imprint, privacy } from "@/content/legal";
import { chips, cv, job, university } from "@/content/profile";
import {
  featuredProjects,
  finderEntries,
  finderEntriesChecked,
} from "@/content/projects";
import { werkbank } from "@/content/werkbank";
import { zeitVersions } from "@/content/zeitmaschine";
import {
  type CheckedOn,
  compareMonths,
  daysSince,
  formatMonthYear,
  isOverdue,
  MAX_UNCHECKED_DAYS,
  monthOf,
  parseCheckedOn,
} from "@/lib/content/freshness";
import { parseCaseStudy } from "@/lib/content/mdx";

// K5 (docs/QUALITAET.md): every time-bound fact carries the day it was last checked, and
// this test fails once a check is older than MAX_UNCHECKED_DAYS. A failure here is a
// finding, not a flake: check the fact, fix it (or have Yannik fix the text), then set
// its `checked` day to today.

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

/** Every time-bound fact with its check day, labelled for the failure message. */
const checks: [label: string, checked: CheckedOn | undefined][] = [
  ...chips
    .filter((c) => !c.live)
    .map((c): [string, CheckedOn | undefined] => [
      `chip "${c.text}"`,
      c.checked,
    ]),
  ...cv
    .filter((e) => e.when.startsWith("seit"))
    .map((e): [string, CheckedOn | undefined] => [`cv "${e.what}"`, e.checked]),
  ["job", job.checked],
  ["university", university.checked],
  [`werkbank "${werkbank.name}"`, werkbank.checked],
  ...featuredProjects.map((p): [string, CheckedOn] => [
    `project tags "${p.slug}"`,
    p.checked,
  ]),
  ["finder entries", finderEntriesChecked],
  ...zeitVersions
    .filter((v) => v.here)
    .map((v): [string, CheckedOn | undefined] => [
      `zeitmaschine "${v.id}"`,
      v.checked,
    ]),
  ["imprint", imprint.checked],
  ["privacy", privacy.checked],
  ["CV PDFs", cvPdfChecked],
  ...proseFacts.map((f): [string, CheckedOn] => [
    `${f.file}: "${f.quote}"`,
    f.checked,
  ]),
];

describe("freshness helpers", () => {
  it("counts whole days from the check to today", () => {
    expect(daysSince("2026-12-01", new Date("2026-12-01T23:30:00Z"))).toBe(0);
    expect(daysSince("2026-11-30", new Date("2026-12-01T00:10:00Z"))).toBe(1);
    expect(daysSince("2026-03-01", new Date("2026-03-31T12:00:00Z"))).toBe(30);
  });

  it("is overdue after MAX_UNCHECKED_DAYS and for days in the future", () => {
    const checked: CheckedOn = "2026-09-01";
    const limit = new Date(
      parseCheckedOn(checked) + MAX_UNCHECKED_DAYS * 86_400_000,
    );
    expect(isOverdue(checked, limit)).toBe(false);
    expect(isOverdue(checked, new Date(limit.getTime() + 86_400_000))).toBe(
      true,
    );
    expect(isOverdue("2026-09-02", new Date("2026-09-01T12:00:00Z"))).toBe(
      true,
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

describe("K5: time-bound facts are checked", () => {
  it("every time-bound fact has a check day", () => {
    const missing = checks.filter(([, c]) => c === undefined).map(([l]) => l);
    expect(missing).toEqual([]);
  });

  it(`no check is older than ${MAX_UNCHECKED_DAYS} days or in the future`, () => {
    const overdue = checks
      .filter(([, c]) => c !== undefined && isOverdue(c, today))
      .map(
        ([label, c]) =>
          `${label}: checked ${c}, ${daysSince(c!, today)} days ago`,
      );
    expect(overdue).toEqual([]);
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
