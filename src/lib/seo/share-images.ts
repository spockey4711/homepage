// What each share image shows, for its image route and for the metadata of the pages
// that link it (the URL carries a hash of the picture, src/lib/seo/share-image.tsx).

import { osLabel, site } from "@/config/site";
import { BLOG_COLOR } from "@/content/blog";
import { getFeaturedProject } from "@/content/projects";
import { formatPostDate, getPostSummary } from "@/lib/content/blog";
import { getCaseStudy } from "@/lib/content/mdx";

import type { ShareImage } from "./share-image";

/** The home page and every page without its own image. */
export const homeShareImage: ShareImage = {
  windowTitle: `${osLabel} · ${site.osTagline}`,
  windowMeta: new URL(site.url).host,
  title: site.owner,
  text: site.positioning,
  color: "coral",
};

/** The list of posts: the blog's name and the owner's positioning line. */
export const blogShareImage: ShareImage = {
  windowTitle: "Blog",
  windowMeta: site.owner,
  title: "Blog",
  text: site.positioning,
  color: BLOG_COLOR,
};

/** Per post: its title, lead and clay colour, the date in the title bar. */
export function postShareImage(slug: string): ShareImage | undefined {
  const post = getPostSummary(slug);
  if (!post) return undefined;
  return {
    windowTitle: "Blog",
    windowMeta: formatPostDate(post.meta.datum),
    title: post.meta.titel,
    text: post.meta.beschreibung,
    color: post.meta.farbe,
  };
}

/** Per case study: its name, teaser and clay colour from projects.ts. */
export async function caseShareImage(
  slug: string,
): Promise<ShareImage | undefined> {
  const project = getFeaturedProject(slug);
  const study = await getCaseStudy(slug);
  if (!project || !study) return undefined;
  return {
    windowTitle: "Case Study",
    windowMeta: project.windowMeta,
    title: project.name,
    text: study.meta.teaser,
    color: project.color,
  };
}
