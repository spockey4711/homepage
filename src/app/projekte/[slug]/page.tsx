import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";

import { CaseStudyContent } from "@/components/content/CaseStudyContent";
import { HidePill } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import { FEATURED_SLUGS, getFeaturedProject } from "@/content/projects";
import { getCaseStudy } from "@/lib/content/mdx";

export function generateStaticParams() {
  return FEATURED_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const study = await getCaseStudy(slug);
  if (!study) return {};
  return {
    title: `${study.meta.titel}, Case Study`,
    description: study.meta.beschreibung,
    alternates: { canonical: `/projekte/${slug}` },
    openGraph: {
      title: `${study.meta.titel}, Case Study`,
      description: study.meta.beschreibung,
    },
  };
}

/** Direct visit: the case study as a full window on the wallpaper, server-rendered. */
export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getFeaturedProject(slug);
  const study = await getCaseStudy(slug);
  if (!project || !study) notFound();
  return (
    <main id="main" className="case-page">
      <HidePill />
      <SpaceLabel label={`Arbeit / ${project.name}`} />
      <article
        className="win case-win"
        aria-labelledby="cs-title"
        style={{ "--dot": `var(--clay-${project.color})` } as CSSProperties}
      >
        <div className="win-bar">
          <Link className="shade shade-x" href="/#arbeit">
            <span className="sr-only">
              Case Study schließen, zurück zum Desktop
            </span>
          </Link>
          <p className="win-title">Case Study</p>
          <span className="grip" aria-hidden="true" />
          <span className="win-meta">{project.windowMeta}</span>
        </div>
        <div className="win-body">
          <CaseStudyContent
            project={project}
            study={study}
            sectionLevel={2}
            title={
              <h1 className="cs-title" id="cs-title">
                {project.name}
              </h1>
            }
          />
        </div>
      </article>
      {/* Mobile: where the ywOS pill sits, like "Zurück" over the page. */}
      <Link className="cs-back only-mobile" href="/#arbeit">
        Übersicht
      </Link>
    </main>
  );
}
