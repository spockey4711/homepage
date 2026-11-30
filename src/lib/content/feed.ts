// The blog's Atom feed (RFC 4287), built from the post list. Pure: no file access, so
// it is easy to test and the route stays a static file at build time.

import type { PostSummary } from "./blog";

export const FEED_PATH = "/blog/feed.xml";
export const FEED_TYPE = "application/atom+xml";

export interface FeedInfo {
  /** Absolute origin, e.g. https://yannikwuenker.de */
  siteUrl: string;
  title: string;
  author: string;
  /** Text under the title in feed readers. */
  subtitle?: string;
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]!);
}

/** A day as an Atom timestamp: midnight UTC. */
function stamp(isoDay: string): string {
  return `${isoDay}T00:00:00Z`;
}

function updatedOf(post: PostSummary): string {
  return post.meta.aktualisiert ?? post.meta.datum;
}

/** Atom feed of the given posts (already filtered and sorted, newest first). */
export function buildAtomFeed(posts: readonly PostSummary[], info: FeedInfo): string {
  const url = (p: string) => new URL(p, info.siteUrl).toString();
  const updated = posts.map(updatedOf).sort().at(-1);
  const entries = posts.map((post) => {
    const link = url(`/blog/${post.slug}`);
    return [
      "  <entry>",
      `    <title>${escapeXml(post.meta.titel)}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(link)}"/>`,
      `    <id>${escapeXml(link)}</id>`,
      `    <published>${stamp(post.meta.datum)}</published>`,
      `    <updated>${stamp(updatedOf(post))}</updated>`,
      `    <summary>${escapeXml(post.meta.beschreibung)}</summary>`,
      "  </entry>",
    ].join("\n");
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="de">',
    `  <title>${escapeXml(info.title)}</title>`,
    ...(info.subtitle ? [`  <subtitle>${escapeXml(info.subtitle)}</subtitle>`] : []),
    `  <link rel="self" type="${FEED_TYPE}" href="${escapeXml(url(FEED_PATH))}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(url("/blog"))}"/>`,
    `  <id>${escapeXml(url("/blog"))}</id>`,
    // An empty feed still needs a date; the epoch says "nothing yet" honestly.
    `  <updated>${updated ? stamp(updated) : "1970-01-01T00:00:00Z"}</updated>`,
    `  <author><name>${escapeXml(info.author)}</name></author>`,
    ...entries,
    "</feed>",
    "",
  ].join("\n");
}
