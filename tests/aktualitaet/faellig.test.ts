import fs from "node:fs";
import { describe, expect, it } from "vitest";

import { daysSince, isDue, MAX_UNCHECKED_DAYS } from "@/lib/content/freshness";

import { checks } from "./checks";

// K5 (docs/QUALITAET.md), the weekly half: which time-bound facts are due for a new check.
// Not part of `pnpm test`, so a due date never blocks a pull request. Runs with
// `pnpm test:aktualitaet`; the Uptime workflow runs it weekly through
// `scripts/uptime.sh aktualitaet` and keeps one issue labelled "aktualitaet" open while
// anything is due. With AKTUALITAET_REPORT set, the due facts also go to that file, one
// per line, for the issue.
// A due fact: check it, fix it if it is wrong (texts are Yannik's), then set its
// `checked` day to the day of the check.

const today = new Date();

describe("K5: time-bound facts are due for a check", () => {
  it(`no check is older than ${MAX_UNCHECKED_DAYS} days`, () => {
    // A missing check day is the gate's business (tests/unit/aktualitaet.test.ts).
    const due = checks.flatMap(([label, checked]) =>
      checked !== undefined && isDue(checked, today)
        ? [
            `${label}: checked ${checked}, ${daysSince(checked, today)} days ago`,
          ]
        : [],
    );
    const report = process.env.AKTUALITAET_REPORT;
    if (report) {
      fs.writeFileSync(report, due.map((line) => `${line}\n`).join(""));
    }
    expect(due).toEqual([]);
  });
});
