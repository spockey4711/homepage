// Gives every `##` and `###` of a text an id from its words, so a section has an
// address: /projekte/fuelivo#learnings (QUALITAET.md, U7). A pure tree transform, so it
// runs inside the synchronous MDX compile (src/lib/content/mdx.ts and blog.ts).

import type { Element, ElementContent, Root, RootContent } from "hast";

import { slugify } from "@/lib/not-found/correct";

const TAGS = new Set(["h2", "h3"]);

function textOf(node: ElementContent | RootContent): string {
  if (node.type === "text") return node.value;
  if ("children" in node)
    return (node.children as ElementContent[]).map(textOf).join("");
  return "";
}

/** The id of a heading: "Meine Rolle" becomes "meine-rolle". */
export function headingId(text: string): string {
  return slugify(text);
}

export function rehypeHeadingIds() {
  return (tree: Root) => {
    const used = new Set<string>();
    const headings: Element[] = [];
    function collect(node: Root | Element) {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        // Ids already there (e.g. the footnotes' label) stay and are taken.
        if (typeof child.properties.id === "string") used.add(child.properties.id);
        if (TAGS.has(child.tagName)) headings.push(child);
        else collect(child);
      }
    }
    collect(tree);
    for (const heading of headings) {
      if (heading.properties.id !== undefined) continue;
      const base = headingId(textOf(heading));
      if (!base) continue;
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      heading.properties.id = id;
    }
  };
}
