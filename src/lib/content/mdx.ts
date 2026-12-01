// Loads Yannik's texts from content/ (MDX with YAML frontmatter) at build time.
// Server-only: uses the file system. Pages that render these are statically generated.
// Reads and compiles synchronously on purpose: with Cache Components, synchronous
// work is part of the prerendered shell, while an async file read would count as
// uncached request-time I/O (docs/adr/0006).

import { evaluateSync } from "@mdx-js/mdx";
import matter from "gray-matter";
import type { MDXContent } from "mdx/types";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import * as runtime from "react/jsx-runtime";
import { z } from "zod";

import { FEATURED_SLUGS, type FeaturedSlug } from "@/content/projects";

import { rehypeHeadingIds } from "./rehype-heading-ids";

export const CONTENT_DIR = path.join(process.cwd(), "content");

export const caseStudySchema = z.object({
  titel: z.string().min(1),
  /** Meta description for search engines, factual. */
  beschreibung: z.string().min(1),
  /** Two sentences in the "Arbeit" window. */
  teaser: z.string().min(1),
  zeitraum: z.string().min(1),
  kennzahlen: z.array(z.string().min(1)).default([]),
});

export type CaseStudyMeta = z.infer<typeof caseStudySchema>;

/**
 * The scaffold every case study follows: these `##` sections, in this order.
 * Further sections (e.g. micro-pad's "Belegung") may follow or sit in between.
 */
export const CASE_STUDY_SECTIONS = [
  "Problem",
  "Meine Rolle",
  "Produktentscheidungen",
  "Architektur",
  "Technische Herausforderungen",
  "Ergebnis",
  "Learnings",
] as const;

/** The `##` headings of a case study body, in order. */
export function sectionHeadings(body: string): string[] {
  return [...body.matchAll(/^## +(.+?)\s*$/gm)].map((m) => m[1]!);
}

/** Scaffold sections missing from `body` or out of order, empty if it follows the scaffold. */
export function missingSections(body: string): string[] {
  const headings = sectionHeadings(body);
  let at = 0;
  const missing: string[] = [];
  for (const section of CASE_STUDY_SECTIONS) {
    const found = headings.indexOf(section, at);
    if (found === -1) missing.push(section);
    else at = found + 1;
  }
  return missing;
}

export interface CaseStudy {
  slug: FeaturedSlug;
  meta: CaseStudyMeta;
  Body: MDXContent;
}

export const PAGES = ["intro", "ueber-mich", "kontakt", "hallo", "blog"] as const;
export type PageName = (typeof PAGES)[number];

function compile(source: string): MDXContent {
  return evaluateSync(source, {
    ...runtime,
    development: false,
    rehypePlugins: [rehypeHeadingIds],
  }).default;
}

/**
 * The parsed file, built once per file content. The pages around the training
 * numbers render per request (docs/adr/0006), and compiling every MDX text again
 * each time would cost ~8 ms a visit. Keyed by the text itself, so `next dev`
 * still picks up an edit.
 */
const built = new Map<string, { raw: string; value: unknown }>();
export function fromFile<T>(
  file: string,
  build: (raw: string) => T,
  /** Separates several results built from one file (e.g. frontmatter and body). */
  key = file,
): T {
  const raw = fs.readFileSync(file, "utf8");
  const hit = built.get(key);
  if (hit?.raw === raw) return hit.value as T;
  const value = build(raw);
  built.set(key, { raw, value });
  return value;
}

export function caseStudyPath(slug: string): string {
  return path.join(CONTENT_DIR, "projekte", `${slug}.mdx`);
}

export function pagePath(name: PageName): string {
  return path.join(CONTENT_DIR, "seiten", `${name}.mdx`);
}

export function isFeaturedSlug(slug: string): slug is FeaturedSlug {
  return (FEATURED_SLUGS as readonly string[]).includes(slug);
}

/** Parses and validates one case study file; throws with the file name on bad frontmatter. */
export function parseCaseStudy(raw: string, file: string): { meta: CaseStudyMeta; body: string } {
  const { data, content } = matter(raw);
  const parsed = caseStudySchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`${file}: invalid frontmatter: ${parsed.error.message}`);
  }
  return { meta: parsed.data, body: content };
}

export const getCaseStudy = cache(async (slug: string): Promise<CaseStudy | null> => {
  if (!isFeaturedSlug(slug)) return null;
  const file = caseStudyPath(slug);
  return fromFile(file, (raw) => {
    const { meta, body } = parseCaseStudy(raw, path.relative(process.cwd(), file));
    return { slug, meta, Body: compile(body) };
  });
});

export const getAllCaseStudies = cache(async (): Promise<CaseStudy[]> => {
  const all = await Promise.all(FEATURED_SLUGS.map((slug) => getCaseStudy(slug)));
  return all.filter((c): c is CaseStudy => c !== null);
});

export const getPage = cache(async (name: PageName): Promise<MDXContent> => {
  return fromFile(pagePath(name), (raw) => compile(matter(raw).content));
});
