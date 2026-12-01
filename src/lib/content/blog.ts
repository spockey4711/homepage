// Blog posts from content/blog/*.mdx (docs/adr/0009). Like the other texts
// (src/lib/content/mdx.ts) they are read and compiled synchronously at build time, so
// they belong to the prerendered shell (docs/adr/0006). Server-only.

import { evaluateSync } from "@mdx-js/mdx";
import matter from "gray-matter";
import type { MDXContent } from "mdx/types";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import * as runtime from "react/jsx-runtime";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { z } from "zod";

import { POST_COLORS, WORDS_PER_MINUTE } from "@/content/blog";

import { CONTENT_DIR, fromFile } from "./mdx";
import { rehypeFigures, rehypeSidenotes } from "./rehype-blog";
import { rehypeHeadingIds } from "./rehype-heading-ids";

export const BLOG_DIR = path.join(CONTENT_DIR, "blog");

/** A date as YAML gives it: `2026-11-30` unquoted becomes a Date, quoted a string. */
const day = z.preprocess(
  (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v),
  z.iso.date(),
);

export const postSchema = z.object({
  titel: z.string().min(1),
  /** Lead under the title, the teaser in the list and the meta description. */
  beschreibung: z.string().min(1),
  /** Publication day, YYYY-MM-DD. */
  datum: day,
  /** Day of the last real change, if any. */
  aktualisiert: day.optional(),
  /** Clay colour of the post (dot, list markers, share image). */
  farbe: z.enum(POST_COLORS).default("mint"),
  /** Drafts are built but listed nowhere (index, feed, sitemap) and not indexed. */
  entwurf: z.boolean().default(false),
});

export type PostMeta = z.infer<typeof postSchema>;

export interface PostSummary {
  slug: string;
  meta: PostMeta;
  /** Reading time in whole minutes, at least 1. */
  minutes: number;
}

export interface Post extends PostSummary {
  Body: MDXContent;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every post file, drafts included: each gets its page. */
export const POST_SLUGS: readonly string[] = fs
  .readdirSync(BLOG_DIR)
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.replace(/\.mdx$/, ""))
  .filter((slug) => {
    if (!SLUG.test(slug))
      throw new Error(`content/blog/${slug}.mdx: use lowercase words and hyphens`);
    return true;
  })
  .sort();

export function postPath(slug: string): string {
  return path.join(BLOG_DIR, `${slug}.mdx`);
}

/** Words in a Markdown text, markup and link targets left out. */
export function wordCount(markdown: string): number {
  const text = markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\^[^\]]+\]:?/g, "")
    .replace(/<[^>]+>/g, " ");
  return text.match(/[\p{L}\p{N}]+(?:[-'’.][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function readingMinutes(markdown: string): number {
  return Math.max(1, Math.round(wordCount(markdown) / WORDS_PER_MINUTE));
}

/** Parses and validates one post file; throws with the file name on bad frontmatter. */
export function parsePost(
  raw: string,
  file: string,
): { meta: PostMeta; body: string } {
  const { data, content } = matter(raw);
  const parsed = postSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`${file}: invalid frontmatter: ${parsed.error.message}`);
  }
  return { meta: parsed.data, body: content };
}

/** MDX with GFM (tables, footnotes, strikethrough), highlighted code, figures, side notes. */
export function compilePost(body: string): MDXContent {
  return evaluateSync(body, {
    ...runtime,
    development: false,
    remarkPlugins: [remarkGfm],
    remarkRehypeOptions: { footnoteLabel: "Anmerkungen" },
    rehypePlugins: [
      [rehypeHighlight, { detect: false }],
      rehypeFigures,
      rehypeSidenotes,
      rehypeHeadingIds,
    ],
  }).default;
}

function isPostSlug(slug: string): boolean {
  return POST_SLUGS.includes(slug);
}

export const getPostSummary = cache((slug: string): PostSummary | null => {
  if (!isPostSlug(slug)) return null;
  const file = postPath(slug);
  return fromFile(file, (raw) => {
    const { meta, body } = parsePost(raw, path.relative(process.cwd(), file));
    return { slug, meta, minutes: readingMinutes(body) };
  });
});

export const getPost = cache((slug: string): Post | null => {
  const summary = getPostSummary(slug);
  if (!summary) return null;
  const file = postPath(slug);
  const Body = fromFile(
    file,
    (raw) => compilePost(parsePost(raw, slug).body),
    `${file}#body`,
  );
  return { ...summary, Body };
});

/** Newest first; on the same day by title. */
export function byDate(a: PostSummary, b: PostSummary): number {
  return (
    b.meta.datum.localeCompare(a.meta.datum) ||
    a.meta.titel.localeCompare(b.meta.titel, "de")
  );
}

/** The published posts, newest first. Drafts never appear in a list. */
export const listPosts = cache((): PostSummary[] =>
  POST_SLUGS.map((slug) => getPostSummary(slug)!)
    .filter((p) => !p.meta.entwurf)
    .sort(byDate),
);

/** The published posts before and after one, for the links under a post. */
export function neighbours(slug: string): {
  newer: PostSummary | null;
  older: PostSummary | null;
} {
  const posts = listPosts();
  const at = posts.findIndex((p) => p.slug === slug);
  if (at === -1) return { newer: null, older: null };
  return { newer: posts[at - 1] ?? null, older: posts[at + 1] ?? null };
}

const longDate = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-11-30" as "30. November 2026". */
export function formatPostDate(isoDay: string): string {
  return longDate.format(new Date(`${isoDay}T00:00:00Z`));
}

export function postHref(slug: string): `/blog/${string}` {
  return `/blog/${slug}`;
}
