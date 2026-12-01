import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { blogComponents } from "@/components/blog/blog-mdx";
import {
  byDate,
  compilePost,
  formatPostDate,
  listPosts,
  parsePost,
  POST_SLUGS,
  readingMinutes,
  wordCount,
  type PostSummary,
} from "@/lib/content/blog";
import { buildAtomFeed, escapeXml } from "@/lib/content/feed";

const ROOT = process.cwd();

function html(markdown: string): string {
  const Body = compilePost(markdown);
  return renderToStaticMarkup(createElement(Body));
}

function summary(
  slug: string,
  meta: Partial<PostSummary["meta"]>,
): PostSummary {
  return {
    slug,
    minutes: 3,
    meta: {
      titel: slug,
      beschreibung: `Über ${slug}`,
      datum: "2026-11-30",
      farbe: "mint",
      entwurf: false,
      ...meta,
    },
  };
}

describe("post files", () => {
  it("all parse, have valid slugs and real dates", () => {
    expect(POST_SLUGS.length).toBeGreaterThan(0);
    for (const slug of POST_SLUGS) {
      const file = `content/blog/${slug}.mdx`;
      const { meta } = parsePost(
        fs.readFileSync(path.join(ROOT, file), "utf8"),
        file,
      );
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(Number.isNaN(Date.parse(meta.datum)), file).toBe(false);
    }
  });

  it("lists published posts only, newest first", () => {
    const posts = listPosts();
    expect(posts.every((p) => !p.meta.entwurf)).toBe(true);
    expect(posts.map((p) => p.slug)).not.toContain("typografie");
    expect([...posts].sort(byDate)).toEqual(posts);
  });

  it("keeps the typography fixture as a draft", () => {
    const raw = fs.readFileSync(
      path.join(ROOT, "content/blog/typografie.mdx"),
      "utf8",
    );
    expect(parsePost(raw, "typografie").meta.entwurf).toBe(true);
  });
});

describe("frontmatter", () => {
  it("accepts unquoted YAML dates and fills defaults", () => {
    const { meta } = parsePost(
      "---\ntitel: T\nbeschreibung: B\ndatum: 2026-11-30\n---\nText",
      "x",
    );
    expect(meta).toEqual({
      titel: "T",
      beschreibung: "B",
      datum: "2026-11-30",
      farbe: "mint",
      entwurf: false,
    });
  });

  it("rejects missing fields, bad dates and unknown colours with the file name", () => {
    expect(() => parsePost("---\ntitel: T\n---\n", "a.mdx")).toThrow(/a\.mdx/);
    expect(() =>
      parsePost(
        "---\ntitel: T\nbeschreibung: B\ndatum: 30.11.2026\n---\n",
        "b.mdx",
      ),
    ).toThrow(/b\.mdx/);
    expect(() =>
      parsePost(
        "---\ntitel: T\nbeschreibung: B\ndatum: 2026-11-30\nfarbe: pink\n---\n",
        "c.mdx",
      ),
    ).toThrow(/c\.mdx/);
  });
});

describe("reading time", () => {
  it("counts words, not markup or link targets", () => {
    expect(
      wordCount("Ein [Link](https://example.org/lang/pfad) und **fett**."),
    ).toBe(4);
    expect(wordCount("![Bild](name) Text")).toBe(2);
    expect(wordCount("Satz[^1] hier.\n\n[^1]: Note")).toBe(3);
  });

  it("rounds to whole minutes, at least one", () => {
    expect(readingMinutes("kurz")).toBe(1);
    expect(readingMinutes("wort ".repeat(200))).toBe(1);
    expect(readingMinutes("wort ".repeat(700))).toBe(4);
  });
});

describe("dates", () => {
  it("writes the long German form, independent of the time zone", () => {
    expect(formatPostDate("2026-11-30")).toBe("30. November 2026");
    expect(formatPostDate("2027-01-01")).toBe("1. Januar 2027");
  });
});

describe("compiled posts", () => {
  it("turns a lone picture with a title into a figure with caption", () => {
    const out = renderToStaticMarkup(
      createElement(compilePost('![Alt](bild "Unterschrift")'), {
        components: {
          img: (p: { alt?: string }) => createElement("img", { alt: p.alt }),
        },
      }),
    );
    expect(out).toBe(
      '<figure><img alt="Alt"/><figcaption>Unterschrift</figcaption></figure>',
    );
  });

  it("marks a placeholder caption, like a placeholder heading", () => {
    const render = (caption: string) =>
      renderToStaticMarkup(
        createElement(compilePost(`![Alt](bild "${caption}")`), {
          components: {
            ...blogComponents(2),
            img: (p: { alt?: string }) => createElement("img", { alt: p.alt }),
          },
        }),
      );
    expect(render("[Bildunterschrift, Yannik]")).toContain(
      '<figcaption><span class="ph">[Bildunterschrift, Yannik]</span></figcaption>',
    );
    expect(render("Unterschrift")).toContain(
      "<figcaption>Unterschrift</figcaption>",
    );
  });

  it("leaves a picture inside running text alone", () => {
    const out = html("Text ![Alt](bild) Text");
    expect(out).toContain('<p>Text <img src="bild" alt="Alt"/> Text</p>');
    expect(out).not.toContain("<figure>");
  });

  it("moves footnotes next to the block that cites them, once", () => {
    const out = html(
      "Erster[^a] Absatz.\n\nZweiter[^a] und[^b].\n\n[^a]: Note A.\n\n[^b]: Note B mit [Link](https://example.org).",
    );
    expect(out).not.toContain("data-footnotes");
    expect(out).not.toContain("aria-describedby");
    const groups = out.match(/<div class="sn-group">/g) ?? [];
    expect(groups).toHaveLength(2);
    expect(out.match(/id="sn-a"/g)).toHaveLength(1);
    expect(out).toContain('href="#sn-a"');
    expect(out).toContain('aria-label="Anmerkung 1"');
    expect(out).toMatch(
      /<div id="sn-b" class="sn" role="note"><p><span class="sn-n"><span class="sr-only">Anmerkung <\/span>2<span class="sr-only">:<\/span><\/span> Note B mit <a href="https:\/\/example.org">Link<\/a>.<\/p><\/div>/,
    );
    // GFM's back links are gone with the list.
    expect(out).not.toContain("data-footnote-backref");
  });

  it("highlights fenced code and keeps its language", () => {
    const out = html("```ts\nconst a = 1;\n```");
    expect(out).toContain('class="hljs language-ts"');
    expect(out).toContain('<span class="hljs-keyword">const</span>');
  });

  it("supports GFM tables and strikethrough", () => {
    const out = html("| a | b |\n| - | -: |\n| 1 | 2 |\n\n~~weg~~");
    expect(out).toContain("<table>");
    expect(out).toContain("<del>weg</del>");
  });
});

describe("Atom feed", () => {
  const info = {
    siteUrl: "https://example.org",
    title: "Blog",
    author: "Y & W",
  };

  it("escapes XML", () => {
    expect(escapeXml(`a < b & "c" 'd' > e`)).toBe(
      "a &lt; b &amp; &quot;c&quot; &apos;d&apos; &gt; e",
    );
  });

  it("has one entry per post with absolute links and the newest update", () => {
    const xml = buildAtomFeed(
      [
        summary("neu", { datum: "2026-12-01", titel: "Neu & frisch" }),
        summary("alt", { datum: "2026-11-01", aktualisiert: "2026-12-05" }),
      ],
      info,
    );
    expect(xml).toMatch(
      /^<\?xml version="1.0" encoding="utf-8"\?>\n<feed xmlns="http:\/\/www.w3.org\/2005\/Atom"/,
    );
    expect(xml.match(/<entry>/g)).toHaveLength(2);
    expect(xml).toContain("<title>Neu &amp; frisch</title>");
    expect(xml).toContain(
      '<link rel="alternate" type="text/html" href="https://example.org/blog/neu"/>',
    );
    expect(xml).toContain(
      '<link rel="self" type="application/atom+xml" href="https://example.org/blog/feed.xml"/>',
    );
    expect(xml).toContain("<author><name>Y &amp; W</name></author>");
    expect(xml).toMatch(
      /<id>https:\/\/example.org\/blog<\/id>\n  <updated>2026-12-05T00:00:00Z<\/updated>/,
    );
    expect(xml).toContain(
      "<published>2026-11-01T00:00:00Z</published>\n    <updated>2026-12-05T00:00:00Z</updated>",
    );
  });

  it("stays valid without posts", () => {
    const xml = buildAtomFeed([], info);
    expect(xml).toContain("<updated>1970-01-01T00:00:00Z</updated>");
    expect(xml).not.toContain("<entry>");
  });
});
