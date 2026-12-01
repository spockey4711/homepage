// Every time-bound fact with the day it was last checked (docs/QUALITAET.md, K5),
// labelled for messages. Shared by the consistency checks on every push
// (tests/unit/aktualitaet.test.ts) and the weekly due check (./faellig.test.ts).

import { cvPdfChecked } from "@/config/site";
import { proseFacts } from "@/content/aktualitaet";
import { imprint, privacy } from "@/content/legal";
import { chips, cv, job, university } from "@/content/profile";
import { featuredProjects, finderEntriesChecked } from "@/content/projects";
import { werkbank } from "@/content/werkbank";
import { zeitVersions } from "@/content/zeitmaschine";
import type { CheckedOn } from "@/lib/content/freshness";

export type TimeBoundCheck = [label: string, checked: CheckedOn | undefined];

export const checks: readonly TimeBoundCheck[] = [
  ...chips
    .filter((c) => !c.live)
    .map((c): TimeBoundCheck => [`chip "${c.text}"`, c.checked]),
  ...cv
    .filter((e) => e.when.startsWith("seit"))
    .map((e): TimeBoundCheck => [`cv "${e.what}"`, e.checked]),
  ["job", job.checked],
  ["university", university.checked],
  [`werkbank "${werkbank.name}"`, werkbank.checked],
  ...featuredProjects.map((p): TimeBoundCheck => [
    `project tags "${p.slug}"`,
    p.checked,
  ]),
  ["finder entries", finderEntriesChecked],
  ...zeitVersions
    .filter((v) => v.here)
    .map((v): TimeBoundCheck => [`zeitmaschine "${v.id}"`, v.checked]),
  ["imprint", imprint.checked],
  ["privacy", privacy.checked],
  ["CV PDFs", cvPdfChecked],
  ...proseFacts.map((f): TimeBoundCheck => [
    `${f.file}: "${f.quote}"`,
    f.checked,
  ]),
];
