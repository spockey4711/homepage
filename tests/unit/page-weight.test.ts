import { describe, expect, it } from "vitest";

import { compareBudgets, pageAssets } from "@/lib/perf/page-weight";

// scripts/check-budgets.mts reads the build of "/" through these (docs/QUALITAET.md).

describe("pageAssets", () => {
  const html = `<!DOCTYPE html><html><head>
    <link rel="preload" as="image" imageSrcSet="/_next/image?url=a.png&amp;w=384 384w"/>
    <link rel="stylesheet" href="/_next/static/chunks/a.css" data-precedence="next"/>
    <link rel="stylesheet" href="/_next/static/chunks/b.css?v=1" data-precedence="next"/>
    <link rel="preload" as="script" fetchPriority="low" href="/_next/static/chunks/main.js"/>
    <link rel="preload" href="/_next/static/media/x.woff2" as="font" crossorigin="" type="font/woff2"/>
    <link rel="canonical" href="https://example.org"/>
    <script src="/_next/static/chunks/main.js" id="_R_" async=""></script>
    <script src="/_next/static/chunks/polyfills.js" noModule=""></script>
    <script src="https://umami.example.org/script.js" defer></script>
    <script>self.__next_f=[]</script>
  </head><body><script src="/_next/static/chunks/page.js" async=""></script></body></html>`;
  const link =
    '</_next/static/media/core.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", ' +
    '</_next/static/media/x.woff2>; rel=preload; as="font"; crossorigin=""';

  it("lists each own script once and skips noModule and other origins", () => {
    expect(pageAssets(html, link).js).toEqual([
      "/_next/static/chunks/main.js",
      "/_next/static/chunks/page.js",
    ]);
  });

  it("lists the stylesheets without query strings", () => {
    expect(pageAssets(html).css).toEqual([
      "/_next/static/chunks/a.css",
      "/_next/static/chunks/b.css",
    ]);
  });

  it("takes preloaded fonts from the Link header and the HTML, once", () => {
    expect(pageAssets(html, link).fonts).toEqual([
      "/_next/static/media/core.woff2",
      "/_next/static/media/x.woff2",
    ]);
    expect(pageAssets("<html></html>", "").fonts).toEqual([]);
  });
});

describe("compareBudgets", () => {
  it("passes at the budget and fails one byte over", () => {
    expect(
      compareBudgets(
        { js: 100, css: 51, fonts: 0 },
        { js: 100, css: 50, fonts: 10 },
      ).map((r) => r.ok),
    ).toEqual([true, false, true]);
  });

  it("refuses a kind without a budget", () => {
    expect(() =>
      compareBudgets({ js: 1, css: 1, fonts: 1 }, {
        js: 1,
        css: 1,
      } as unknown as Record<"js" | "css" | "fonts", number>),
    ).toThrow("No budget for fonts");
  });
});
