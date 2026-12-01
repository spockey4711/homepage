import fs from "node:fs";
import path from "node:path";

import { DEMO_IDS } from "@/content/demos";
import { DEFAULT_ROLE, ROLE_IDS } from "@/content/rollen";
import { ZEIT_IDS } from "@/content/zeitmaschine";

/**
 * Slugs from the MDX files: src/content/projects.ts imports pictures Playwright cannot
 * load, and tests/unit/content.test.ts holds the files to FEATURED_SLUGS.
 */
export const slugsIn = (dir: string) =>
  fs
    .readdirSync(path.join(process.cwd(), "content", dir))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""));

export const CASE_STUDIES = slugsIn("projekte");

/**
 * Every page except the home page, blog drafts included (only the sitemap leaves them
 * out), and the 404 page twice: top level and notFound() in a dynamic route.
 */
export const PAGES: readonly string[] = [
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
  "/gibt-es-nicht",
  "/projekte/gibt-es-nicht",
];
