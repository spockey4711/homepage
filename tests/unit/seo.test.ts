import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { legacyRedirects } from "@/config/legacy-redirects";
import { contact, homeTitle, osLabel, site } from "@/config/site";
import { job, university } from "@/content/profile";
import { featuredProjects, finderEntries } from "@/content/projects";
import { ZEIT_IDS, zeitHref } from "@/content/zeitmaschine";
import { homeJsonLd, jsonLdHtml } from "@/lib/seo/json-ld";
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

describe("home page title and description", () => {
  it("names the person, the field and the city before the OS", () => {
    expect(homeTitle).toBe(
      `${site.owner} · ${site.field}, ${site.city} · ${osLabel}`,
    );
    expect(homeTitle.length).toBeLessThanOrEqual(60);
  });

  it("keeps the meta description long enough for a search result snippet", () => {
    expect(site.description.length).toBeGreaterThanOrEqual(110);
    expect(site.description.length).toBeLessThanOrEqual(160);
    expect(site.description).toContain(site.owner);
    expect(site.description).not.toContain(site.positioning);
  });

  it("names only projects that the site shows", () => {
    const names = finderEntries.map((e) => e.name.toLowerCase());
    for (const named of ["Fuelivo", "Hockey-Videoanalyse", "Musikarchiv"]) {
      expect(site.description).toContain(named);
      expect(names).toContain(named.toLowerCase());
    }
  });
});

describe("JSON-LD", () => {
  const parsed = JSON.parse(jsonLdHtml(homeJsonLd)) as {
    "@context": string;
    "@graph": Record<string, unknown>[];
  };
  const byType = (t: string) => parsed["@graph"].find((n) => n["@type"] === t);

  it("serialises to parseable JSON with a Person and a WebSite", () => {
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"].map((n) => n["@type"]).sort()).toEqual([
      "Person",
      "WebSite",
    ]);
  });

  it("describes the person with facts from the site config and profile", () => {
    expect(byType("Person")).toMatchObject({
      "@id": `${site.url}/#person`,
      name: site.owner,
      url: `${site.url}/`,
      jobTitle: job.title,
      worksFor: { name: job.employer },
      affiliation: { name: university.name },
      address: { addressLocality: site.city },
      sameAs: [contact.github.href, contact.linkedin.href],
    });
  });

  it("links the website to the person", () => {
    expect(byType("WebSite")).toMatchObject({
      url: `${site.url}/`,
      name: site.owner,
      description: site.description,
      author: { "@id": `${site.url}/#person` },
    });
  });

  it("escapes < so the script tag cannot be closed from inside", () => {
    const html = jsonLdHtml({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "Thing", name: "</script>" }],
    });
    expect(html).not.toContain("<");
  });
});

describe("legacy redirects", () => {
  const sitemapPaths = new Set(
    sitemap().map((entry) => new URL(entry.url).pathname),
  );

  it("point at pages that exist", () => {
    for (const { destination } of legacyRedirects) {
      const isPublicFile = fs.existsSync(path.join("public", destination));
      expect(
        sitemapPaths.has(destination) ||
          destination === "/sitemap.xml" ||
          isPublicFile,
        destination,
      ).toBe(true);
    }
  });

  it("never shadow a page of this site and list each source once", () => {
    const sources = legacyRedirects.map((r) => r.source);
    for (const s of sources) expect(sitemapPaths.has(s), s).toBe(false);
    expect(new Set(sources).size).toBe(sources.length);
  });
});
