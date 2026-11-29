import { site } from "@/config/site";
import { FEATURED_SLUGS, getFeaturedProject } from "@/content/projects";
import { getCaseStudy } from "@/lib/content/mdx";
import {
  renderShareImage,
  shareImageSize,
  shareImageType,
} from "@/lib/seo/share-image";

export const alt = `Case Study · ${site.owner}`;
export const size = shareImageSize;
export const contentType = shareImageType;

export function generateStaticParams() {
  return FEATURED_SLUGS.map((slug) => ({ slug }));
}

/** Per case study: its name, teaser and clay colour from projects.ts. */
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getFeaturedProject(slug);
  const study = await getCaseStudy(slug);
  if (!project || !study) return new Response(null, { status: 404 });
  return renderShareImage({
    windowTitle: "Case Study",
    windowMeta: project.windowMeta,
    title: project.name,
    text: study.meta.teaser,
    color: project.color,
  });
}
