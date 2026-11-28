// Loads Yannik's texts from content/ (MDX with YAML frontmatter) at build time.
// Server-only: uses the file system. Pages that render these are statically generated.

import { evaluate } from "@mdx-js/mdx";
import matter from "gray-matter";
import type { MDXContent } from "mdx/types";
import fs from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import * as runtime from "react/jsx-runtime";
import { z } from "zod";

import { FEATURED_SLUGS, type FeaturedSlug } from "@/content/projects";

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

export interface CaseStudy {
  slug: FeaturedSlug;
  meta: CaseStudyMeta;
  Body: MDXContent;
}

export const PAGES = ["intro", "ueber-mich", "kontakt"] as const;
export type PageName = (typeof PAGES)[number];

async function compile(source: string): Promise<MDXContent> {
  const mod = await evaluate(source, { ...runtime, development: false });
  return mod.default;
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
  const raw = await fs.readFile(file, "utf8");
  const { meta, body } = parseCaseStudy(raw, path.relative(process.cwd(), file));
  return { slug, meta, Body: await compile(body) };
});

export const getAllCaseStudies = cache(async (): Promise<CaseStudy[]> => {
  const all = await Promise.all(FEATURED_SLUGS.map((slug) => getCaseStudy(slug)));
  return all.filter((c): c is CaseStudy => c !== null);
});

export const getPage = cache(async (name: PageName): Promise<MDXContent> => {
  const raw = await fs.readFile(pagePath(name), "utf8");
  return compile(matter(raw).content);
});
