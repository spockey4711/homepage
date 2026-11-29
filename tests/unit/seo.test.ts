import { describe, expect, it } from "vitest";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { site } from "@/config/site";
import { featuredProjects } from "@/content/projects";
import { ZEIT_IDS, zeitHref } from "@/content/zeitmaschine";
import { absoluteUrl, pageMetadata } from "@/lib/seo/metadata";

describe("sitemap", () => {
  const urls = sitemap().map((entry) => entry.url);

  it("lists the home page and every public case study as absolute URLs", () => {
    expect(urls).toContain(`${site.url}/`);
    for (const p of featuredProjects) {
      expect(urls).toContain(`${site.url}/projekte/${p.slug}`);
    }
  });

  it("lists every time machine version, the demos and the legal pages", () => {
    for (const id of ZEIT_IDS)
      expect(urls).toContain(absoluteUrl(zeitHref(id)));
    expect(urls).toContain(`${site.url}/demos/zimmer`);
    expect(urls).toContain(`${site.url}/impressum`);
    expect(urls).toContain(`${site.url}/datenschutz`);
  });

  it("leaves out the API and the 2001 easter egg, and lists nothing twice", () => {
    expect(urls.some((u) => u.includes("/api"))).toBe(false);
    expect(urls).not.toContain(`${site.url}/2001`);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith(site.url)).toBe(true);
  });
});

describe("robots", () => {
  it("allows the site, keeps crawlers out of /api and points to the sitemap", () => {
    const r = robots();
    expect(r.sitemap).toBe(`${site.url}/sitemap.xml`);
    expect(r.rules).toEqual({ userAgent: "*", allow: "/", disallow: "/api/" });
  });
});

describe("page metadata", () => {
  it("sets canonical URL and the full Open Graph block", () => {
    const m = pageMetadata({
      title: "Impressum",
      description: "x",
      path: "/impressum",
    });
    expect(m.alternates?.canonical).toBe("/impressum");
    expect(m.openGraph).toMatchObject({
      type: "website",
      locale: "de_DE",
      url: "/impressum",
      title: "Impressum",
      description: "x",
    });
  });

  it("leaves the description out when the page has none", () => {
    const m = pageMetadata({ title: "Zimmer 3D", path: "/demos/zimmer" });
    expect(m).not.toHaveProperty("description");
    expect(m.openGraph).not.toHaveProperty("description");
  });
});
