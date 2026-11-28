import { notFound } from "next/navigation";

import { CaseStudyContent } from "@/components/content/CaseStudyContent";
import { CaseStudyOverlay } from "@/components/content/CaseStudyOverlay";
import { FEATURED_SLUGS, getFeaturedProject } from "@/content/projects";
import { getCaseStudy } from "@/lib/content/mdx";

export const dynamicParams = false;

export function generateStaticParams() {
  return FEATURED_SLUGS.map((slug) => ({ slug }));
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
  return (
    <CaseStudyOverlay
      key={slug}
      slug={slug}
      name={project.name}
      color={project.color}
    >
      <CaseStudyContent project={project} study={study} sectionLevel={3} />
    </CaseStudyOverlay>
  );
}
