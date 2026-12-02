import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import type { ReactNode } from "react";

import { ProjectShot } from "@/components/desktop/ProjectShot";
import { PadKeymap } from "@/components/micropad/PadKeymap";
import { PagesCss } from "@/components/os/RouteCss";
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

/**
 * Section headings one level below the case study title: h2 under the page's h1, h4
 * under the window's h3 (the bar's "Case Study" is its h2).
 */
function headings(inWindow: boolean): MDXComponents {
  if (!inWindow) return caseStudyComponents;
  return {
    ...caseStudyComponents,
    h2: ({ children }: { children?: ReactNode }) => <h4>{children}</h4>,
    h3: ({ children }: { children?: ReactNode }) => <h5>{children}</h5>,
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
 * that opens over the desktop. Both show the same title and content; `inWindow` only
 * sets the heading ranks (h1 on the page, h3 under the window bar's h2).
 */
export function CaseStudyContent({
  project,
  study,
  inWindow,
  titleId,
}: {
  project: FeaturedProject;
  study: CaseStudy;
  inWindow: boolean;
  /** Id of the title, which names the page's article or the window. */
  titleId: string;
}) {
  const { meta, Body } = study;
  const Title = inWindow ? "h3" : "h1";
  return (
    <div className="cs">
      <PagesCss />
      {/* Focus lands on the window's title on open: a start point, not a control. */}
      <Title
        className="cs-title"
        id={titleId}
        tabIndex={inWindow ? -1 : undefined}
      >
        {project.name}
      </Title>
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
      <div className="cs-body" data-in-window={inWindow || undefined}>
        <Body components={headings(inWindow)} />
      </div>
      <NextProject project={project} inWindow={inWindow} />
    </div>
  );
}
