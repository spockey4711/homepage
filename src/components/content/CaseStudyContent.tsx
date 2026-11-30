import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import type { ReactNode } from "react";

import { ProjectShot } from "@/components/desktop/ProjectShot";
import { PadKeymap } from "@/components/micropad/PadKeymap";
import { featuredProjects, type FeaturedProject } from "@/content/projects";
import type { CaseStudy } from "@/lib/content/mdx";
import { IMAGE_SIZES } from "@/shells/config";

import { mdxComponents } from "./mdx-components";
import { Text } from "./Text";

/** What a case study's MDX may use besides Markdown, e.g. `<Belegung />`. */
const caseStudyComponents: MDXComponents = {
  ...mdxComponents,
  Belegung: PadKeymap,
};

/** Section headings one level below the case study title. */
function headings(level: 2 | 3): MDXComponents {
  if (level === 2) return caseStudyComponents;
  return {
    ...caseStudyComponents,
    h2: ({ children }: { children?: ReactNode }) => <h3>{children}</h3>,
    h3: ({ children }: { children?: ReactNode }) => <h4>{children}</h4>,
  };
}

/** The project after this one, round the list of featured projects. */
function nextProject(project: FeaturedProject): FeaturedProject {
  const at = featuredProjects.findIndex((p) => p.slug === project.slug);
  return featuredProjects[(at + 1) % featuredProjects.length]!;
}

/**
 * Mobile slot at the end: "Nächstes Projekt". In the window it replaces the current
 * history entry, so Back always leads to the page underneath. The full page links plainly:
 * a client-side link would open the next one as a window over this page.
 */
function NextProject({
  project,
  inWindow,
}: {
  project: FeaturedProject;
  inWindow: boolean;
}) {
  const next = nextProject(project);
  const content = (
    <>
      <span>Nächstes Projekt</span> <b>{next.name}</b>
    </>
  );
  return (
    <p className="cs-next only-mobile">
      {inWindow ? (
        <Link href={`/projekte/${next.slug}`} replace scroll={false}>
          {content}
        </Link>
      ) : (
        <a href={`/projekte/${next.slug}`}>{content}</a>
      )}
    </p>
  );
}

/**
 * The case study itself, shared by the full page (/projekte/<slug>) and the window
 * that opens over the desktop. `sectionLevel` keeps the heading outline right in both.
 */
export function CaseStudyContent({
  project,
  study,
  sectionLevel,
  title,
}: {
  project: FeaturedProject;
  study: CaseStudy;
  sectionLevel: 2 | 3;
  /** Rendered above everything on the full page (the h1). */
  title?: ReactNode;
}) {
  const { meta, Body } = study;
  return (
    <div className="cs">
      {title}
      <Text className="cs-teaser">{meta.teaser}</Text>
      <dl className="cs-facts">
        <div>
          <dt>Zeitraum</dt>
          <dd>{meta.zeitraum}</dd>
        </div>
        <div>
          <dt>Stack</dt>
          <dd>{project.stack}</dd>
        </div>
        {project.links.length > 0 ? (
          <div>
            <dt>Links</dt>
            <dd className="cs-links">
              {project.links.map((l) => (
                <a key={l.href} href={l.href}>
                  {l.label}
                </a>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>
      {meta.kennzahlen.length > 0 ? (
        <ul className="tags cs-kpis" aria-label="Kennzahlen">
          {meta.kennzahlen.map((k) => (
            <li key={k} className="tag">
              {k}
            </li>
          ))}
        </ul>
      ) : null}
      <ProjectShot project={project} sizes={IMAGE_SIZES.caseStudy} eager />
      <div className="cs-body" data-level={sectionLevel}>
        <Body components={headings(sectionLevel)} />
      </div>
      <NextProject project={project} inWindow={sectionLevel === 3} />
    </div>
  );
}
