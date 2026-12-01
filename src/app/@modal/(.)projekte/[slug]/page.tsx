import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CaseStudyContent } from "@/components/content/CaseStudyContent";
import { CaseStudyOverlay } from "@/components/content/CaseStudyOverlay";
import { FEATURED_SLUGS, getFeaturedProject } from "@/content/projects";
import { getCaseStudy } from "@/lib/content/mdx";
import { caseStudyMetadata } from "@/lib/seo/case-study-metadata";

export function generateStaticParams() {
  return FEATURED_SLUGS.map((slug) => ({ slug }));
}

/** Same title as the page: the window lives at the same address. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  return caseStudyMetadata((await params).slug);
}

/** Case study opened from the desktop: rendered as a window over the running OS. */
export default async function CaseStudyWindow({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getFeaturedProject(slug);
  const study = await getCaseStudy(slug);
  if (!project || !study) notFound();
  // Not "cs-title": the page of a case study left earlier may still be in the DOM.
  const titleId = `case-${slug}-name`;
  return (
    <CaseStudyOverlay
      key={slug}
      slug={slug}
      name={project.name}
      meta={project.windowMeta}
      titleId={titleId}
      color={project.color}
    >
      <CaseStudyContent
        project={project}
        study={study}
        inWindow
        titleId={titleId}
      />
    </CaseStudyOverlay>
  );
}
