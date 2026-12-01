import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import { DEMO_IDS } from "@/content/demos";
import { DEFAULT_ROLE, ROLE_IDS } from "@/content/rollen";
import { ZEIT_IDS } from "@/content/zeitmaschine";

import { axe, PHASES, settled, violations, zeitIn } from "../support/axe";

// docs/QUALITAET.md, X3: axe on every page and in every phase, the whole document with
// the shell's chrome. The home page in every phase is in tageszeit.spec.ts (desktop) and
// mobile-glass.spec.ts (phone); single windows in their own specs.

/**
 * Slugs from the MDX files: src/content/projects.ts imports pictures Playwright cannot
 * load, and tests/unit/content.test.ts holds the files to FEATURED_SLUGS.
 */
const slugsIn = (dir: string) =>
  fs
    .readdirSync(path.join(process.cwd(), "content", dir))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""));

const CASE_STUDIES = slugsIn("projekte");

const PAGES: readonly string[] = [
  ...CASE_STUDIES.map((slug) => `/projekte/${slug}`),
  "/impressum",
  "/datenschutz",
  "/blog",
  ...slugsIn("blog").map((slug) => `/blog/${slug}`),
  "/hallo",
  "/zeitmaschine",
  ...ZEIT_IDS.slice(1).map((version) => `/zeitmaschine/${version}`),
  ...DEMO_IDS.map((demo) => `/demos/${demo}`),
  ...ROLE_IDS.filter((id) => id !== DEFAULT_ROLE).map((id) => `/als/${id}`),
  // 404: the top-level page and notFound() in a dynamic route.
  "/gibt-es-nicht",
  "/projekte/gibt-es-nicht",
];

// The 3D bundle of a demo is blocked, as in demos.spec.ts: software WebGL takes the CPU
// the parallel tests need. axe checks the page shell with its still image.
test.beforeEach(async ({ page }) => {
  await page.route("**/demos/*/assets/mount-*.js", (r) => r.abort());
});

test.describe("axe on every page", () => {
  for (const path of PAGES) {
    test(`${path} in every phase`, async ({ page }) => {
      test.slow();
      for (const phase of PHASES) {
        await page.goto(`${path}?zeit=${zeitIn(phase)}`);
        await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
        // Every page has its h1 at once; on the 404 also while the cat reads.
        await expect(
          page.getByRole("heading", { level: 1 }).first(),
        ).toBeVisible();
        await settled(page);
        expect.soft(await violations(axe(page)), phase).toEqual([]);
      }
    });
  }
});

test.describe("axe on the case study window", () => {
  for (const slug of CASE_STUDIES) {
    test(`${slug} in every phase`, async ({ page }) => {
      test.slow();
      for (const phase of PHASES) {
        await page.goto(`/?zeit=${zeitIn(phase)}`);
        await expect(page.locator("html")).toHaveAttribute("data-phase", phase);
        const link = page
          .locator(`[data-win="${slug}"]`)
          .getByRole("link", { name: /Case Study/ });
        // On the phone the stretched card link lies under the picture.
        await link.evaluate((el) =>
          el.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        await link.click();
        await expect(page).toHaveURL(new RegExp(`/projekte/${slug}$`));
        await expect(page.locator(`[data-win="case-${slug}"]`)).toBeVisible();
        await settled(page);
        expect.soft(await violations(axe(page)), phase).toEqual([]);
      }
    });
  }
});
