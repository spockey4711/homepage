import { expect, test, type APIRequestContext } from "@playwright/test";
import { readdirSync } from "node:fs";

import { site } from "@/config/site";
import { PHASE_THEME_COLOR } from "@/lib/time/theme-color";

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

// The pages with a share image of their own; every other page uses the home page's.
const imagePages = [
  "/",
  "/blog",
  ...readdirSync("content/blog")
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => `/blog/${f.replace(/\.mdx$/, "")}`),
  ...featuredProjects.map((p) => `/projekte/${p.slug}`),
];

/** The page's og:image and twitter:image, as paths on this server. */
async function shareImages(request: APIRequestContext, path: string) {
  const html = await (await request.get(path)).text();
  return ['property="og:image"', 'name="twitter:image"'].map((key) => {
    const url = html.match(new RegExp(`<meta ${key} content="([^"]*)"`))?.[1];
    expect(url, `${path} ${key}`).toBeTruthy();
    return (url ?? "").replace(site.url, "").replaceAll("&amp;", "&");
  });
}

for (const path of imagePages) {
  test(`${path} links share images: JPEGs of at most 300 KB`, async ({
    request,
  }) => {
    for (const image of await shareImages(request, path)) {
      const res = await request.get(image);
      expect(res.status(), image).toBe(200);
      expect(res.headers()["content-type"]).toBe("image/jpeg");
      const body = await res.body();
      expect([...body.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
      // Link previews skip or time out on large images (HOME-71).
      expect(body.length).toBeLessThanOrEqual(300 * 1024);
    }
  });
}

// Link previews cache by URL (HOME-118): the address carries a hash of the picture, so
// a changed picture gets a new address. Different pictures, different addresses.
test("each share image address names its picture", async ({ request }) => {
  const seen = new Map<string, string>();
  for (const path of imagePages) {
    const [og] = await shareImages(request, path);
    const id = og?.match(/\/opengraph-image\/([0-9a-f]{16})(\?|$)/)?.[1];
    expect(id, `${path}: ${og}`).toBeTruthy();
    expect(seen.get(id ?? ""), `${path} shares its id`).toBeUndefined();
    seen.set(id ?? "", path);
  }
});

// Icons and manifest (HOME-71, HOME-100): the addresses browsers and crawlers ask for
// without reading the page, each with its own type.
const metaFiles = [
  { path: "/favicon.ico", type: "image/x-icon" },
  { path: "/icon.svg", type: "image/svg+xml" },
  { path: "/apple-icon.png", type: "image/png" },
  { path: "/apple-touch-icon.png", type: "image/png" },
  { path: "/apple-touch-icon-precomposed.png", type: "image/png" },
  { path: "/manifest.webmanifest", type: "application/manifest+json" },
  { path: "/icons/icon-192.png", type: "image/png" },
  { path: "/icons/icon-512.png", type: "image/png" },
  { path: "/icons/icon-maskable-512.png", type: "image/png" },
];

for (const { path, type } of metaFiles) {
  test(`${path} answers 200 as ${type}`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain(type);
    expect((await res.body()).length).toBeGreaterThan(0);
  });
}

test("the head links icons, manifest and theme colour, and every link loads", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const head = html.slice(0, html.indexOf("</head>"));
  const links = [...head.matchAll(/<link ([^>]*)>/g)].map((m) => m[1] ?? "");
  const href = (rel: string, type?: string) =>
    links
      .filter(
        (l) =>
          l.includes(`rel="${rel}"`) && (!type || l.includes(`type="${type}"`)),
      )
      .map((l) => l.match(/href="([^"]+)"/)?.[1])
      .filter((h): h is string => Boolean(h));

  const expected = [
    ...href("icon", "image/svg+xml"),
    ...href("icon", "image/x-icon"),
    ...href("apple-touch-icon"),
    ...href("manifest"),
  ];
  expect(href("icon", "image/svg+xml")).toHaveLength(1);
  expect(href("icon", "image/x-icon")).toHaveLength(1);
  expect(href("apple-touch-icon")).toHaveLength(1);
  expect(href("manifest")).toHaveLength(1);
  for (const url of expected) {
    const res = await request.get(url.replaceAll("&amp;", "&"));
    expect(res.status(), url).toBe(200);
  }
  expect(head).toContain(
    `<meta name="theme-color" content="${PHASE_THEME_COLOR.day}"/>`,
  );
  expect(head).toContain(
    `<meta name="apple-mobile-web-app-title" content="${site.osName}"/>`,
  );
});

test("the theme colour follows the day phase", async ({ page }) => {
  // Next adds the tag a second time after hydration; both have to follow.
  const color = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('meta[name="theme-color"]')]
        .map((m) => m.getAttribute("content"))
        .join(" "),
    );
  await page.goto("/?zeit=22:30");
  await expect
    .poll(color)
    .toMatch(new RegExp(`^(${PHASE_THEME_COLOR.night} ?)+$`));
  await page.goto("/?zeit=12:00");
  await expect
    .poll(color)
    .toMatch(new RegExp(`^(${PHASE_THEME_COLOR.day} ?)+$`));
});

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
