// Lighthouse CI for the start page (docs/QUALITAET.md, "Performance-Budgets"), run by
// the "Lighthouse" job in .github/workflows/ci.yml after `pnpm build`:
//   LH_PRESET=mobile pnpm lighthouse   (or desktop)
// Three runs against `next start`, judged on the median run. Lighthouse throttles by
// simulation, so LCP here is not the DevTools "Slow 4G, CPU 4x" figure of the LCP
// budget; budgets.json holds its own limits for it, with room for CI noise.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const budgets = JSON.parse(
  readFileSync(join(import.meta.dirname, "budgets.json"), "utf8"),
).lighthouse;
const preset = process.env.LH_PRESET === "desktop" ? "desktop" : "mobile";
const port = Number(process.env.LH_PORT ?? 3700);

const median = (assertion) => [
  "error",
  { ...assertion, aggregationMethod: "median-run" },
];

const config = {
  ci: {
    collect: {
      startServerCommand: `pnpm exec next start -p ${port} -H 127.0.0.1`,
      startServerReadyPattern: "Ready",
      url: [`http://127.0.0.1:${port}/`],
      numberOfRuns: 3,
      settings: {
        ...(preset === "desktop" ? { preset: "desktop" } : {}),
        chromeFlags: "--headless=new --no-sandbox",
      },
    },
    assert: {
      assertions: {
        "categories:accessibility": median({ minScore: 1 }),
        "categories:seo": median({ minScore: 1 }),
        "categories:best-practices": median({ minScore: 1 }),
        "cumulative-layout-shift": median({ maxNumericValue: budgets.cls }),
        "largest-contentful-paint": median({
          maxNumericValue: budgets.lcpMs[preset],
        }),
      },
    },
    upload: { target: "filesystem", outputDir: `lighthouse-reports/${preset}` },
  },
};

export default config;
