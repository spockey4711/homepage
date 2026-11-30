import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";

import { site } from "@/config/site";

// The case studies, one MDX file each (src/content/projects.ts imports images,
// which Playwright cannot load).
const featuredProjects = readdirSync("content/projekte")
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => ({ slug: f.replace(/\.mdx$/, "") }));

// Findability against the production build: robots, sitemap, the share images and the
// head of every kind of page. Plain requests, so one project is enough.

test.beforeEach(() =>
  test.skip(
    test.info().project.name !== "desktop",
    "requests only, desktop runs them",
  ),
);

test("robots.txt points to the sitemap and keeps crawlers out of /api", async ({
  request,
}) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain(`Sitemap: ${site.url}/sitemap.xml`);
  expect(body).toContain("Disallow: /api/");
});

test("the sitemap lists every case study", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  for (const p of featuredProjects) {
    expect(xml).toContain(`<loc>${site.url}/projekte/${p.slug}</loc>`);
  }
});

const images = [
  "/opengraph-image",
  "/twitter-image",
  ...featuredProjects.flatMap((p) => [
    `/projekte/${p.slug}/opengraph-image`,
    `/projekte/${p.slug}/twitter-image`,
  ]),
];

for (const path of images) {
  test(`${path} is a PNG`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    expect((await res.body()).subarray(1, 4).toString()).toBe("PNG");
  });
}

const pages = [
  { path: "/", image: "/opengraph-image" },
  ...featuredProjects.map((p) => ({
    path: `/projekte/${p.slug}`,
    image: `/projekte/${p.slug}/opengraph-image`,
  })),
  { path: "/zeitmaschine", image: "/opengraph-image" },
  { path: "/zeitmaschine/astro", image: "/opengraph-image" },
  { path: "/demos/zimmer", image: "/opengraph-image" },
  { path: "/impressum", image: "/opengraph-image" },
  { path: "/datenschutz", image: "/opengraph-image" },
];

for (const { path, image } of pages) {
  test(`${path} has canonical URL, Open Graph and its share image`, async ({
    request,
  }) => {
    const html = await (await request.get(path)).text();
    const meta = (attr: string, key: string) =>
      html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];
    const url = `${site.url}${path === "/" ? "" : path}`;
    expect(html).toMatch(new RegExp(`<link rel="canonical" href="${url}/?"`));
    expect(meta("property", "og:url")).toMatch(new RegExp(`^${url}/?$`));
    expect(meta("property", "og:type")).toBe("website");
    expect(meta("property", "og:locale")).toBe("de_DE");
    expect(meta("property", "og:image")).toContain(`${site.url}${image}`);
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
    expect(meta("name", "twitter:image")).toContain(
      `${site.url}${image.replace("opengraph", "twitter")}`,
    );
  });
}

test("the home page shows the positioning line and describes itself at length", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const meta = (attr: string, key: string) =>
    html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];
  expect(html).toContain(`<p class="positioning">${site.positioning}</p>`);
  expect(meta("name", "description")).toBe(site.description);
  expect(meta("property", "og:description")).toBe(site.description);
  expect(html).toContain(`"description":"${site.description}"`);
});
