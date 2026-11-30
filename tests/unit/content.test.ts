import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { contact, site } from "@/config/site";
import { imprint, legalEntity, privacy } from "@/content/legal";
import { chips, cv, facts, sports, trashItems } from "@/content/profile";
import {
  FEATURED_SLUGS,
  featuredProjects,
  finderEntries,
} from "@/content/projects";
import { roles } from "@/content/rollen";
import {
  caseStudySchema,
  missingSections,
  parseCaseStudy,
} from "@/lib/content/mdx";

import {
  findForbiddenTerms,
  findPrivateProjects,
} from "../support/forbidden-terms";

// Rules for every visible string (carried over from portfolio-garage):
// only the plain hyphen, no emoji, trimmed. Plus: the NDA capstone project is never named
// (tests/support/forbidden-terms.ts).

const ROOT = process.cwd();

function strings(value: unknown, at = "content"): [string, string][] {
  if (typeof value === "string") return [[at, value]];
  if (Array.isArray(value))
    return value.flatMap((v, i) => strings(v, `${at}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) =>
      k === "src" || k === "exploded" ? [] : strings(v, `${at}.${k}`),
    );
  }
  return [];
}

function files(dir: string, ext: RegExp): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p, ext) : ext.test(e.name) ? [p] : [];
  });
}

const contentFiles = files(path.join(ROOT, "content"), /\.(mdx|md)$/);
const visibleFiles = [
  ...contentFiles,
  path.join(ROOT, "public/2001/index.html"),
  path.join(ROOT, "public/2001/app.js"),
  ...files(path.join(ROOT, "src"), /\.(ts|tsx)$/),
];

const data: [string, string][] = [
  ...strings(site, "site"),
  ...strings(contact, "contact"),
  ...strings({ facts, chips, cv, sports, trashItems }, "profile"),
  ...strings(featuredProjects, "featuredProjects"),
  ...strings(finderEntries, "finderEntries"),
  ...strings({ imprint, privacy }, "legal"),
  ...strings(roles, "roles"),
];

describe("visible text", () => {
  it("uses the plain hyphen only, no en or em dash", () => {
    for (const [where, text] of data) expect(text, where).not.toMatch(/[–—]/);
    for (const file of visibleFiles) {
      expect(
        fs.readFileSync(file, "utf8"),
        path.relative(ROOT, file),
      ).not.toMatch(/[–—]/);
    }
  });

  it("has no emoji", () => {
    for (const [where, text] of data)
      expect(text, where).not.toMatch(/\p{Extended_Pictographic}/u);
    for (const file of visibleFiles) {
      expect(
        fs.readFileSync(file, "utf8"),
        path.relative(ROOT, file),
      ).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("is trimmed and not empty", () => {
    for (const [where, text] of data) {
      expect(text, where).toBe(text.trim());
      expect(text, where).not.toBe("");
    }
  });

  it("never mentions the NDA project", () => {
    for (const file of visibleFiles) {
      expect(
        findForbiddenTerms(fs.readFileSync(file, "utf8")),
        path.relative(ROOT, file),
      ).toEqual([]);
    }
    for (const [where, text] of data)
      expect(findForbiddenTerms(text), where).toEqual([]);
  });
});

describe("projects", () => {
  it("has a case study file with valid frontmatter for every featured project, and no others", () => {
    const mdx = fs
      .readdirSync(path.join(ROOT, "content/projekte"))
      .filter((f) => f.endsWith(".mdx"));
    expect(mdx.map((f) => f.replace(/\.mdx$/, "")).sort()).toEqual(
      [...FEATURED_SLUGS].sort(),
    );
    for (const slug of FEATURED_SLUGS) {
      const file = `content/projekte/${slug}.mdx`;
      const { meta } = parseCaseStudy(
        fs.readFileSync(path.join(ROOT, file), "utf8"),
        file,
      );
      expect(caseStudySchema.safeParse(meta).success, file).toBe(true);
      for (const [where, text] of strings(meta, file)) {
        expect(text, where).not.toMatch(/[–—]/);
      }
    }
  });

  it("follows the case study scaffold in every case study", () => {
    for (const slug of FEATURED_SLUGS) {
      const file = `content/projekte/${slug}.mdx`;
      const { body } = parseCaseStudy(
        fs.readFileSync(path.join(ROOT, file), "utf8"),
        file,
      );
      expect(missingSections(body), file).toEqual([]);
    }
  });

  it("measures projects by impact, not by commits or lines of code", () => {
    // With agents writing the code, commit and line counts say little.
    const output = /\b(commits?|zeilen|lines|loc)\b/i;
    for (const slug of FEATURED_SLUGS) {
      const file = `content/projekte/${slug}.mdx`;
      const { meta } = parseCaseStudy(
        fs.readFileSync(path.join(ROOT, file), "utf8"),
        file,
      );
      for (const k of meta.kennzahlen) expect(k, file).not.toMatch(output);
    }
    for (const p of featuredProjects)
      for (const tag of p.tags) expect(tag, p.slug).not.toMatch(output);
  });

  it("shows only finished projects in two folders, without status labels", () => {
    expect(new Set(finderEntries.map((e) => e.folder))).toEqual(
      new Set(["fertig", "archiv"]),
    );
    const fertig = finderEntries.filter((e) => e.folder === "fertig").length;
    const archiv = finderEntries.filter((e) => e.folder === "archiv").length;
    expect(fertig).toBeGreaterThanOrEqual(8);
    expect(fertig).toBeLessThanOrEqual(10);
    expect(archiv).toBeGreaterThanOrEqual(4);
    expect(archiv).toBeLessThanOrEqual(6);
    const all = JSON.stringify({ featuredProjects, finderEntries });
    expect(all).not.toMatch(/pausiert|abgebrochen|inaktiv/i);
  });

  it("leaves out forks and projects on someone else's base", () => {
    const names = finderEntries.map((e) => e.name.toLowerCase()).join(" ");
    expect(names).not.toContain("voiceink");
    // The other forks are hashed, see tests/support/forbidden-terms.ts.
    expect(findPrivateProjects(names)).toEqual([]);
  });

  it("keeps private and unreleased projects hidden", () => {
    const all = JSON.stringify({ featuredProjects, finderEntries });
    expect(findPrivateProjects(all)).toEqual([]);
  });

  it("links out over https only", () => {
    for (const e of finderEntries)
      for (const href of [e.live, e.repo])
        if (href) expect(href, e.name).toMatch(/^https:\/\//);
    for (const p of featuredProjects)
      for (const l of p.links) expect(l.href, p.slug).toMatch(/^https:\/\//);
  });
});

describe("legal pages", () => {
  it("both name the responsible person with postal address and mail", () => {
    for (const page of [imprint, privacy]) {
      const lines = page.sections.flatMap((s) => s.address ?? []);
      expect(lines, page.title).toContain(legalEntity.name);
      expect(lines, page.title).toContain(legalEntity.street);
      const hrefs = page.sections.flatMap((s) =>
        (s.links ?? []).map((l) => l.href),
      );
      expect(hrefs, page.title).toContain(`mailto:${legalEntity.email}`);
    }
  });

  it("mentions Cloudflare in the privacy policy", () => {
    expect(privacy.sections.map((s) => s.heading)).toContain("Cloudflare");
  });
});

describe("site config", () => {
  it("names the OS in one place", () => {
    expect(site.osName).toBe("ywOS");
    expect(site.osVersion).toBe("1.0");
    expect(site.osTagline).toBe("personal runtime");
    expect(site.kernelName).toBe("Wünkernel");
  });
});

describe("the 2001 page", () => {
  const html = fs.readFileSync(
    path.join(ROOT, "public/2001/index.html"),
    "utf8",
  );
  const js = fs.readFileSync(path.join(ROOT, "public/2001/app.js"), "utf8");
  const slug = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

  it("lists exactly the Finder entries without a case study in its directory", () => {
    const rows = [...html.matchAll(/<tr data-folder="(\w+)">.*?>([\w-]+)\/</g)];
    const expected = finderEntries.filter((e) => !e.caseStudy);
    expect(rows.map((r) => r[2]).sort()).toEqual(
      expected.map((e) => slug(e.name)).sort(),
    );
    for (const [, folder, name] of rows) {
      const entry = expected.find((e) => slug(e.name) === name);
      expect(folder, name).toBe(entry?.folder);
    }
  });

  it("only links projects from the Finder in its web ring", () => {
    const names = new Set(finderEntries.map((e) => slug(e.name)));
    const ring = [...js.matchAll(/\{ name: "([^"]+)"/g)].map((m) =>
      slug(m[1]!),
    );
    expect(ring.length).toBeGreaterThan(0);
    for (const name of ring) expect(names, name).toContain(name);
  });

  it("shows nothing paused and no construction bars", () => {
    expect(html).not.toMatch(/pausiert|construction|data-status/i);
    expect(js).not.toMatch(/pausiert/i);
  });

  it("links mail and LinkedIn with the real values from the site config", () => {
    expect(html).toContain(`href="${contact.mail.href}">${contact.mail.text}<`);
    expect(html).toContain(
      `href="${contact.linkedin.href}">linkedin.com/in/${contact.linkedin.text}<`,
    );
    expect(html).not.toMatch(/mail@…|\[URL folgt\]/);
  });

  it("only displays the visitor counter and stores nothing for it", () => {
    expect(js).not.toMatch(/ew-visits/);
    expect(js).toMatch(/var VISITORS = \d+;/);
  });
});
