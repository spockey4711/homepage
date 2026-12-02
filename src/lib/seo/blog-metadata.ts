import type { Metadata } from "next";

import { site } from "@/config/site";
import { getPostSummary, type PostSummary } from "@/lib/content/blog";
import { FEED_PATH, FEED_TYPE } from "@/lib/content/feed";

import { pageMetadata, type PageMeta } from "./metadata";
import { blogShareImage, postShareImage } from "./share-images";

/** The feed, for readers that find it through the page (autodiscovery). */
export const feedAlternate = {
  types: { [FEED_TYPE]: [{ url: FEED_PATH, title: `Blog von ${site.owner}` }] },
} satisfies NonNullable<Metadata["alternates"]>;

/**
 * Metadata of a blog page: the shared page metadata plus the feed link, and for a
 * post the article fields. Drafts are reachable by their address but not indexed.
 */
export async function blogMetadata({
  post,
  ...page
}: PageMeta & { post?: PostSummary }): Promise<Metadata> {
  const base = await pageMetadata(page);
  if (!post) {
    return {
      ...base,
      alternates: { ...base.alternates, ...feedAlternate },
    };
  }
  return {
    ...base,
    alternates: { ...base.alternates, ...feedAlternate },
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: post.meta.datum,
      ...(post.meta.aktualisiert && { modifiedTime: post.meta.aktualisiert }),
      authors: [site.owner],
    },
    ...(post.meta.entwurf && { robots: { index: false, follow: true } }),
  };
}

/**
 * Metadata of the blog list, shared by the page and the window over the OS: both live
 * at /blog, so the window sets the same document title as the page.
 */
export function blogIndexMetadata(): Promise<Metadata> {
  return blogMetadata({
    title: "Blog",
    path: "/blog",
    imageBase: "/blog",
    image: blogShareImage,
  });
}

/** Metadata of a post, shared by its page and its window, like the list's. */
export async function postMetadata(slug: string): Promise<Metadata> {
  const post = getPostSummary(slug);
  if (!post) return {};
  return blogMetadata({
    title: post.meta.titel,
    description: post.meta.beschreibung,
    path: `/blog/${slug}`,
    imageBase: `/blog/${slug}`,
    image: postShareImage(slug),
    post,
  });
}
