import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/seo/metadata";
import { publicPages } from "@/lib/seo/pages";

/**
 * Every public page (src/lib/seo/pages.ts). Left out: /api (no pages) and the /2001
 * easter egg, a static file without its own metadata that is meant to be found through
 * the time machine, not to compete with the home page.
 * No lastModified: the content files carry no reliable date, and a build date says nothing.
 * Blog posts are the exception: their frontmatter dates them.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages().map(({ path, lastModified }) => ({
    url: absoluteUrl(path),
    ...(lastModified ? { lastModified } : {}),
  }));
}
