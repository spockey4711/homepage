// Shared page metadata. Next merges `openGraph` shallowly per segment: a page that sets
// it replaces the layout's whole object, so every page builds it here from the same base.
// The share images come from the opengraph-image / twitter-image files. Because a page
// that sets `openGraph` drops the layout's images, every page names its images here:
// the root ones, or those of its own segment (`imageBase`, case studies).

import type { Metadata } from "next";

import { osSignature, site } from "@/config/site";

/** Open Graph fields every page shares. */
export const baseOpenGraph = {
  type: "website",
  locale: "de_DE",
  siteName: osSignature,
} as const satisfies Metadata["openGraph"];

export interface PageMeta {
  /** Page title; the layout's template adds the OS label. */
  title: string;
  /** Existing text only (frontmatter, content files); leave out if there is none. */
  description?: string;
  /** Path of the page, made absolute through `metadataBase`. */
  path: string;
  /** Segment whose opengraph-image / twitter-image files belong to the page. */
  imageBase?: string;
}

/** Title, description, canonical URL and Open Graph of one page. */
export function pageMetadata({
  title,
  description,
  path,
  imageBase = "",
}: PageMeta): Metadata {
  return {
    title,
    ...(description && { description }),
    alternates: { canonical: path },
    openGraph: {
      ...baseOpenGraph,
      title,
      ...(description && { description }),
      url: path,
      images: [`${imageBase}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      images: [`${imageBase}/twitter-image`],
    },
  };
}

/** Absolute URL on the site's origin (sitemap, robots). */
export function absoluteUrl(path: string): string {
  return new URL(path, site.url).toString();
}
