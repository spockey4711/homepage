// Checks the bytes the start page loads against budgets.json, from the build output
// alone: run after `pnpm build`, no server, no browser, the same numbers every time.
//   node scripts/check-budgets.mts
// Counts what DevTools shows as "Transferred" (docs/QUALITAET.md, "Performance-
// Budgets"): JavaScript and CSS gzip-compressed (zlib's default level, as `next start`
// serves them), fonts as stored (woff2 is compressed already), plus the response
// headers of each file as a fixed allowance from budgets.json.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import {
  compareBudgets,
  pageAssets,
  type AssetKind,
} from "../src/lib/perf/page-weight.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const next = join(root, ".next");

interface Budgets {
  page: string;
  headerBytesPerFile: number;
  bytes: Record<AssetKind, number>;
}

const budgets = JSON.parse(
  readFileSync(join(root, "budgets.json"), "utf8"),
) as Budgets;

// The prerendered shell of "/" and the headers Next sends with it (font preloads).
const html = readFileSync(join(next, "server/app/index.html"), "utf8");
const meta = JSON.parse(
  readFileSync(join(next, "server/app/index.meta"), "utf8"),
) as { headers?: Record<string, string> };
const assets = pageAssets(html, meta.headers?.link ?? "");

function size(url: string, kind: AssetKind): number {
  const file = readFileSync(join(next, url.replace(/^\/_next\//, "")));
  return kind === "fonts" ? file.length : gzipSync(file).length;
}

const measured = {} as Record<AssetKind, number>;
for (const kind of ["js", "css", "fonts"] as const) {
  measured[kind] = assets[kind].reduce(
    (sum, url) => sum + size(url, kind) + budgets.headerBytesPerFile,
    0,
  );
}

const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`;
const results = compareBudgets(measured, budgets.bytes);
console.log(`Bytes on ${budgets.page} (budgets.json):`);
for (const r of results) {
  const files = assets[r.kind].length;
  console.log(
    `  ${r.ok ? "ok  " : "OVER"} ${r.kind.padEnd(5)} ${kb(r.bytes).padStart(9)} of ${kb(r.budget)} (${files} files)`,
  );
}
if (results.some((r) => !r.ok)) {
  console.error(
    "A budget is exceeded. Make the page lighter; a budget may only get stricter (docs/QUALITAET.md).",
  );
  process.exit(1);
}
