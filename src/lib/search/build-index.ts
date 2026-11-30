import { dockItems, legalLinks } from "@/config/navigation";
import { contact, cvPdf, kernelLabel, site } from "@/config/site";
import { BLOG_COLOR } from "@/content/blog";
import { demoPage } from "@/content/demos";
import { trashItems } from "@/content/profile";
import { FOLDERS, featuredProjects, finderEntries } from "@/content/projects";
import { zeitVersions } from "@/content/zeitmaschine";
import { listPosts } from "@/lib/content/blog";
import { isPlaceholder } from "@/lib/content/placeholder";

import type { WohinEntry } from "./types";

/** Splits a stack line like "FastAPI, React (Hooks)" into single terms. */
function terms(stack: string): string[] {
  return stack
    .split(/[,()+]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Everything "Wohin?" can go to: the five sections, the CV, the four main projects, every other
 * Finder entry (entries with a case study are the main projects themselves, so they
 * appear once and open the case study), the programs and the legal pages.
 * Built on the server from the typed content; about 25 entries.
 */
export function buildWohinIndex(): WohinEntry[] {
  const sectionKeywords: Record<string, string[]> = {
    dateien: ["Finder", "Ordner", ...FOLDERS],
    kontakt: Object.values(contact).map((c) => c.label),
  };
  const sections: WohinEntry[] = dockItems.map((d) => ({
    id: `section:${d.anchor}`,
    kind: "section",
    label: d.label,
    keywords: sectionKeywords[d.anchor] ?? [],
    color: d.color,
    action: { type: "section", anchor: d.anchor },
  }));

  const documents: WohinEntry[] = [
    {
      id: "document:lebenslauf",
      kind: "document",
      label: contact.cv.label,
      keywords: ["CV", "Resume", "PDF"],
      detail: "PDF",
      color: "rose",
      action: { type: "document", href: cvPdf.de },
    },
  ];

  const projects: WohinEntry[] = featuredProjects.map((p) => {
    const file = finderEntries.find((e) => e.caseStudy === p.slug);
    return {
      id: `project:${p.slug}`,
      kind: "project",
      label: p.name,
      keywords: [
        ...terms(p.stack),
        ...(file ? terms(file.stack) : []),
        ...p.tags,
        p.windowMeta,
        ...(p.keywords ?? []),
      ],
      detail: p.windowMeta,
      color: p.color,
      action: { type: "caseStudy", slug: p.slug },
    };
  });

  const files: WohinEntry[] = finderEntries
    .filter((e) => !e.caseStudy)
    .map((e) => {
      const href = e.live ?? e.repo;
      return {
        id: `file:${slugify(e.name)}`,
        kind: "file",
        label: e.name,
        keywords: [
          ...terms(e.stack),
          e.folder,
          String(e.year),
          ...(e.keywords ?? []),
        ],
        detail: e.folder,
        color: e.folder === "fertig" ? "mint" : "sand",
        action: e.demo
          ? { type: "page", href: demoPage(e.demo) }
          : href
            ? { type: "external", href }
            : { type: "finder", folder: e.folder },
      };
    });

  const programs: WohinEntry[] = [
    {
      id: "program:trash",
      kind: "program",
      label: "Papierkorb",
      keywords: trashItems.map((t) => t.name),
      color: "sand",
      action: { type: "app", app: "trash" },
    },
    {
      id: "program:browser",
      kind: "program",
      label: "Zeitmaschine",
      keywords: [
        "Browser",
        "Internet",
        "yannikwuenker.de",
        ...zeitVersions.map((v) => v.title),
      ],
      color: "lilac",
      glyph: "browser",
      action: { type: "page", href: "/zeitmaschine" },
    },
    {
      id: "program:blog",
      kind: "program",
      label: "Blog",
      // Post titles find the blog; placeholders are no search terms.
      keywords: [
        "Texte",
        "Artikel",
        "Feed",
        ...listPosts()
          .map((p) => p.meta.titel)
          .filter((t) => !isPlaceholder(t)),
      ],
      color: BLOG_COLOR,
      glyph: "blog",
      action: { type: "blog" },
    },
    {
      id: "program:system",
      kind: "program",
      label: `Über ${site.osName}`,
      keywords: [kernelLabel, site.osTagline, "System"],
      color: "coral",
      action: { type: "app", app: "system" },
    },
    {
      id: "program:benutzer",
      kind: "program",
      label: "Benutzer wechseln",
      // Not the role names: "Hockey" or "Studium" should find the projects first.
      keywords: ["Rolle", "Ansicht", "Anmelden", "Login"],
      color: "blue",
      action: { type: "app", app: "benutzer" },
    },
    {
      id: "program:belegung",
      kind: "program",
      label: "Tastenbelegung",
      keywords: ["micro-pad", "Belegung", "Shortcuts", "Tastenkürzel", "Layer"],
      searchOnly: true,
      color: "mint",
      action: { type: "app", app: "belegung" },
    },
    {
      id: "program:bedienung",
      kind: "program",
      label: "Bedienungshilfen",
      keywords: [
        "Barrierefreiheit",
        "Einstellungen",
        "Schrift",
        "Kontrast",
        "Transparenz",
        "Bewegung",
        "Farbfilter",
        "Farbblind",
        "Farbenblind",
        "Accessibility",
      ],
      color: "mint",
      glyph: "bedienung",
      // A setting, not a destination: beside the legal links, so the panel still fits.
      quiet: true,
      action: { type: "app", app: "bedienung" },
    },
  ];

  const legal: WohinEntry[] = legalLinks.map((l) => ({
    id: `legal:${l.href.slice(1)}`,
    kind: "legal",
    label: l.label,
    keywords: [],
    action: { type: "page", href: l.href },
  }));

  return [
    ...sections,
    ...documents,
    ...projects,
    ...files,
    ...programs,
    ...legal,
  ];
}
