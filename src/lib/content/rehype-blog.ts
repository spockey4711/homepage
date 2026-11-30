// Two small rehype steps for blog posts (docs/adr/0009). Pure tree transforms, so
// they run inside the synchronous MDX compile (src/lib/content/blog.ts).

import type { Element, ElementContent, Root, RootContent } from "hast";

function isElement(node: unknown, tag?: string): node is Element {
  return (
    typeof node === "object" &&
    node !== null &&
    (node as Element).type === "element" &&
    (tag === undefined || (node as Element).tagName === tag)
  );
}

function isBlank(node: ElementContent | RootContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

function textOf(node: ElementContent | RootContent): string {
  if (node.type === "text") return node.value;
  if ("children" in node)
    return (node.children as ElementContent[]).map(textOf).join("");
  return "";
}

/**
 * `![Alt](bild "Bildunterschrift")` alone in its paragraph becomes a figure: the
 * image plus a figcaption from its title. A paragraph cannot hold a figure.
 */
export function rehypeFigures() {
  function visit(parent: Root | Element) {
    parent.children = parent.children.map((child) => {
      if (!isElement(child)) return child;
      const content = child.children.filter((c) => !isBlank(c));
      const img = content[0];
      if (child.tagName === "p" && content.length === 1 && isElement(img, "img")) {
        const { title, ...properties } = img.properties;
        const figure: Element = {
          type: "element",
          tagName: "figure",
          properties: {},
          children: [{ ...img, properties }],
        };
        if (typeof title === "string" && title.trim() !== "") {
          figure.children.push({
            type: "element",
            tagName: "figcaption",
            properties: {},
            children: [{ type: "text", value: title.trim() }],
          });
        }
        return figure;
      }
      visit(child);
      return child;
    });
  }
  return (tree: Root) => visit(tree);
}

interface Ref {
  /** The footnote's label as written, e.g. "1" or "quelle". */
  label: string;
  /** Number shown in the text. */
  number: string;
}

const FN_PREFIX = "#user-content-fn-";

/** Every footnote reference (`sup > a[data-footnote-ref]`) inside a node. */
function refsIn(node: ElementContent | RootContent, out: Ref[] = []): Ref[] {
  if (!isElement(node)) return out;
  const href = node.properties.href;
  if (
    node.tagName === "a" &&
    node.properties.dataFootnoteRef !== undefined &&
    typeof href === "string" &&
    href.startsWith(FN_PREFIX)
  ) {
    const label = href.slice(FN_PREFIX.length);
    node.properties = {
      href: `#sn-${label}`,
      id: node.properties.id,
      className: ["sn-ref"],
      ariaLabel: `Anmerkung ${textOf(node)}`,
    };
    out.push({ label, number: textOf(node) });
    return out;
  }
  for (const child of node.children) refsIn(child, out);
  return out;
}

/** The note's paragraphs without GFM's back link and its leading space. */
function noteBody(li: Element): ElementContent[] {
  const strip = (nodes: ElementContent[]): ElementContent[] =>
    nodes
      .filter(
        (n) => !(isElement(n, "a") && n.properties.dataFootnoteBackref !== undefined),
      )
      .map((n) => (isElement(n) ? { ...n, children: strip(n.children) } : n));
  const body = strip(li.children).filter((n) => !isBlank(n));
  const last = body.at(-1);
  if (isElement(last, "p")) {
    const tail = last.children.at(-1);
    if (tail?.type === "text") tail.value = tail.value.trimEnd();
  }
  return body;
}

/**
 * Footnotes as side notes. GFM collects them in a section at the end; here each note
 * moves next to the block that first cites it: the block and its notes become one
 * `.sn-group`, which CSS lays out as text column plus margin column on wide windows
 * and as text followed by the note on narrow ones. One copy of every note, so screen
 * readers and keyboard users get exactly what the eye gets; the reference links to it.
 */
export function rehypeSidenotes() {
  return (tree: Root) => {
    const at = tree.children.findIndex(
      (n) => isElement(n, "section") && n.properties.dataFootnotes !== undefined,
    );
    if (at === -1) return;
    const section = tree.children[at] as Element;
    tree.children.splice(at, 1);

    const notes = new Map<string, ElementContent[]>();
    const list = section.children.find((n) => isElement(n, "ol")) as
      | Element
      | undefined;
    for (const li of list?.children ?? []) {
      if (!isElement(li, "li")) continue;
      const id = String(li.properties.id ?? "");
      notes.set(id.replace(/^user-content-fn-/, ""), noteBody(li));
    }

    const placed = new Set<string>();
    const children: RootContent[] = [];
    for (const block of tree.children) {
      const refs = refsIn(block).filter(({ label }) => {
        if (placed.has(label) || !notes.has(label)) return false;
        placed.add(label);
        return true;
      });
      if (refs.length === 0 || !isElement(block)) {
        children.push(block);
        continue;
      }
      const asides: Element[] = refs.map(({ label, number }) => {
        const body = notes.get(label)!;
        const hidden = (value: string): Element => ({
          type: "element",
          tagName: "span",
          properties: { className: ["sr-only"] },
          children: [{ type: "text", value }],
        });
        const marker: Element = {
          type: "element",
          tagName: "span",
          properties: { className: ["sn-n"] },
          children: [
            hidden("Anmerkung "),
            { type: "text", value: number },
            hidden(":"),
          ],
        };
        const first = body[0];
        const content: ElementContent[] = isElement(first, "p")
          ? [{ ...first, children: [marker, { type: "text", value: " " }, ...first.children] }, ...body.slice(1)]
          : [marker, ...body];
        return {
          type: "element",
          tagName: "div",
          properties: { id: `sn-${label}`, className: ["sn"], role: "note" },
          children: content,
        };
      });
      children.push({
        type: "element",
        tagName: "div",
        properties: { className: ["sn-group"] },
        children: [
          block,
          {
            type: "element",
            tagName: "div",
            properties: { className: ["sn-col"] },
            children: asides,
          },
        ],
      });
    }
    tree.children = children;
  };
}
