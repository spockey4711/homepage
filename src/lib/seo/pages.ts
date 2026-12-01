import { dockItems, legalLinks } from "@/config/navigation";
import { DEMO_IDS, demoPage, demos } from "@/content/demos";
import { featuredProjects } from "@/content/projects";
import {
  getZeitVersion,
  ZEIT_IDS,
  zeitHref,
  zeitLabel,
} from "@/content/zeitmaschine";
import { listPosts, postHref } from "@/lib/content/blog";

export interface PublicPage {
  path: string;
  /** What the page is called on the site: project name, post title, version. */
  label: string;
  /** Blog posts only: the date of their last change, from the frontmatter. */
  lastModified?: string;
}

/**
 * Every public page, built from the same content files that drive the pages, so a new
 * case study, time machine version, demo or post shows up on its own. The sitemap lists
 * them, the 404 page corrects typos against them. Left out: /api (no pages) and the
 * /2001 easter egg (see sitemap.ts). Drafts stay out.
 */
export function publicPages(): PublicPage[] {
  const home = dockItems.find((d) => d.anchor === "start")!;
  return [
    { path: "/", label: home.label },
    ...featuredProjects.map((p) => ({
      path: `/projekte/${p.slug}`,
      label: p.name,
    })),
    ...ZEIT_IDS.map((id, i) => ({
      path: zeitHref(id),
      // The first version's page is the time machine itself.
      label: i === 0 ? "Zeitmaschine" : zeitLabel(getZeitVersion(id)!),
    })),
    ...DEMO_IDS.map((id) => ({ path: demoPage(id), label: demos[id].title })),
    { path: "/blog", label: "Blog" },
    ...legalLinks.map((l) => ({ path: l.href, label: l.label })),
    ...listPosts().map((p) => ({
      path: postHref(p.slug),
      label: p.meta.titel,
      lastModified: p.meta.aktualisiert ?? p.meta.datum,
    })),
  ];
}
