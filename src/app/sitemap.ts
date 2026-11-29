import type { MetadataRoute } from "next";

import { legalLinks } from "@/config/navigation";
import { DEMO_IDS, demoPage } from "@/content/demos";
import { featuredProjects } from "@/content/projects";
import { ZEIT_IDS, zeitHref } from "@/content/zeitmaschine";
import { absoluteUrl } from "@/lib/seo/metadata";

/**
 * Every public page. Built from the same content files that drive the pages, so a new
 * case study, time machine version or demo shows up here on its own. Left out: /api
 * (no pages) and the /2001 easter egg, a static file without its own metadata that is
 * meant to be found through the time machine, not to compete with the home page.
 * No lastModified: the content files carry no reliable date, and a build date says nothing.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    ...featuredProjects.map((p) => `/projekte/${p.slug}`),
    ...ZEIT_IDS.map(zeitHref),
    ...DEMO_IDS.map(demoPage),
    ...legalLinks.map((l) => l.href),
  ];
  return paths.map((path) => ({ url: absoluteUrl(path) }));
}
