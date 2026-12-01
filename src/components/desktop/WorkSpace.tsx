import Link from "next/link";
import type { CSSProperties } from "react";

import { Text } from "@/components/content/Text";
import { Window } from "@/components/os/Window";
import { featuredProjects } from "@/content/projects";
import { orderBy, type Role } from "@/content/rollen";
import { getAllCaseStudies } from "@/lib/content/mdx";
import { IMAGE_SIZES, SHELL_MEDIA } from "@/shells/config";

import { ProjectShot } from "./ProjectShot";

/** Grid slot per position on the desktop (desktop/shell.css); the first is the big one. */
const SLOTS = ["slot-lead", "slot-2", "slot-3", "slot-4", "slot-5"] as const;

export async function WorkSpace({ role }: { role: Role }) {
  const projects = orderBy(featuredProjects, (p) => p.slug, role.projects);
  const studies = await getAllCaseStudies();
  const teaser = new Map(studies.map((s) => [s.slug, s.meta.teaser]));
  return (
    <section
      className="space space-work"
      id="arbeit"
      data-space="Arbeit"
      data-group="arbeit"
      aria-labelledby="arbeit-h"
    >
      <h2 className="space-h" id="arbeit-h">
        Arbeit{" "}
        <span className="space-n">{featuredProjects.length} Fenster</span>
      </h2>
      {projects.map((p, i) => (
        <Window
          key={p.slug}
          id={p.slug}
          group="arbeit"
          order={i}
          initialZ={projects.length - i}
          title={p.name}
          titleAs="h3"
          meta={p.windowMeta}
          className={`win-proj ${SLOTS[i] ?? ""}`}
          style={{ "--dot": `var(--clay-${p.color})` } as CSSProperties}
        >
          {/* The first shot is the LCP on phones; on the desktop it starts below the
              first viewport, so only the mobile shell preloads it. */}
          <ProjectShot
            project={p}
            sizes={IMAGE_SIZES.work}
            eager={i === 0}
            preloadMedia={SHELL_MEDIA.mobile}
          />
          <div className="proj-meta">
            <ul className="tags" aria-label="Eckdaten">
              {p.tags.map((t) => (
                <li key={t} className={t === "live" ? "tag tag-live" : "tag"}>
                  {t}
                </li>
              ))}
            </ul>
            <p className="stack">{p.stack}</p>
            <Text className="proj-teaser">
              {teaser.get(p.slug) ?? "[2 Sätze zum Projekt, Yannik]"}
            </Text>
            <p className="links">
              {p.links.map((l) => (
                <a key={l.href} href={l.href}>
                  {l.label}
                </a>
              ))}
              {/* Mobile: stretched over the whole card (mobile/shell.css). */}
              <Link
                className="case-link"
                href={`/projekte/${p.slug}`}
                scroll={false}
              >
                <span className="sr-only">{p.name}, </span>Case Study
              </Link>
            </p>
          </div>
        </Window>
      ))}
    </section>
  );
}
