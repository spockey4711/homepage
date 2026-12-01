import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { dockItems } from "@/config/navigation";
import { FEATURED_SLUGS } from "@/content/projects";
import { compilePost } from "@/lib/content/blog";
import { getCaseStudy, sectionHeadings } from "@/lib/content/mdx";
import { headingId } from "@/lib/content/rehype-heading-ids";

function html(markdown: string): string {
  return renderToStaticMarkup(createElement(compilePost(markdown)));
}

// Sections have addresses (QUALITAET.md, U7): /projekte/fuelivo#learnings.
describe("heading ids", () => {
  it("turns a heading into a readable id", () => {
    expect(headingId("Meine Rolle")).toBe("meine-rolle");
    expect(headingId("Über die Größe")).toBe("ueber-die-groesse");
  });

  it("gives h2 and h3 an id, numbers repeats, keeps the footnote label", () => {
    const out = html(
      "## Eins\n\nText.[^1]\n\n### Zwei\n\n## Eins\n\n[^1]: Notiz.\n",
    );
    expect(out).toContain('<h2 id="eins">');
    expect(out).toContain('<h3 id="zwei">');
    expect(out).toContain('<h2 id="eins-2">');
    expect(out).not.toMatch(/id="anmerkungen"/);
  });

  it("every case study section has its id, none taken by a section of /", async () => {
    const anchors = new Set(dockItems.map((d) => d.anchor));
    for (const slug of FEATURED_SLUGS) {
      const study = await getCaseStudy(slug);
      const raw = fs.readFileSync(
        path.join(process.cwd(), "content", "projekte", `${slug}.mdx`),
        "utf8",
      );
      // Embedded components (micro-pad's keymap) are not what this checks.
      const components = { Belegung: () => null };
      const out = renderToStaticMarkup(
        createElement(study!.Body, { components }),
      );
      for (const heading of sectionHeadings(raw)) {
        const id = headingId(heading);
        expect(out, `${slug}: ${heading}`).toContain(`id="${id}"`);
        expect(anchors.has(id), `${slug}: #${id} is a section of /`).toBe(
          false,
        );
      }
    }
  });
});
