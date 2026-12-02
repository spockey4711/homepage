// Shared page metadata. Next merges `openGraph` shallowly per segment: a page that sets
// it replaces the layout's whole object, so every page builds it here from the same base.
// The share images come from the opengraph-image / twitter-image files. Because a page
// that sets `openGraph` drops the layout's images, every page names its images here:
// the root ones, or those of its own segment (`imageBase`, case studies). Their URL
// ends in the hash of the picture (HOME-118), so the page needs the picture's content.

import type { Metadata } from "next";

import { osSignature, site } from "@/config/site";

import { shareImageId, type ShareImage } from "./share-image";
import { homeShareImage } from "./share-images";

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
  /** What that segment's share image shows; the root image by default. */
  image?: ShareImage;
}

/** Title, description, canonical URL and Open Graph of one page. */
export async function pageMetadata({
  title,
  description,
  path,
  imageBase = "",
  image = homeShareImage,
}: PageMeta): Promise<Metadata> {
  const id = await shareImageId(image);
  return {
    title,
    ...(description && { description }),
    alternates: { canonical: path },
    openGraph: {
      ...baseOpenGraph,
      title,
      ...(description && { description }),
      url: path,
      images: [`${imageBase}/opengraph-image/${id}`],
    },
    twitter: {
      card: "summary_large_image",
      images: [`${imageBase}/twitter-image/${id}`],
    },
  };
}

/** Absolute URL on the site's origin (sitemap, robots). */
export function absoluteUrl(path: string): string {
  return new URL(path, site.url).toString();
}
