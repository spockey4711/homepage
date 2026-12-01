import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import { featuredProjects } from "@/content/projects";
import { listPosts } from "@/lib/content/blog";
import {
  align,
  displayPath,
  normalize,
  slugify,
  suggest,
  typos,
} from "@/lib/not-found/correct";
import { buildDestinations } from "@/lib/not-found/destinations";

const destinations = buildDestinations();

function meant(path: string): string | null {
  return suggest(path, destinations)?.destination.href ?? null;
}

describe("typos", () => {
  it("counts a swapped pair of letters as one typo", () => {
    expect(typos("blgo", "blog")).toBe(1);
    expect(typos("/zeitmaschiene", "/zeitmaschine")).toBe(1);
    expect(typos("impresum", "impressum")).toBe(1);
  });

  it("counts insertions, deletions and substitutions", () => {
    expect(typos("", "abc")).toBe(3);
    expect(typos("abc", "abc")).toBe(0);
    expect(typos("kitten", "sitting")).toBe(3);
    expect(typos("/Blog", "/blog")).toBe(1);
  });
});

describe("normalize and displayPath", () => {
  it("folds case, umlauts, file endings and slashes", () => {
    expect(normalize("/Über-Mich/")).toBe("ueber-mich");
    expect(normalize("/impressum.html?x=1")).toBe("impressum");
    expect(normalize("/%C3%BCber")).toBe("ueber");
    expect(slugify("Über mich")).toBe("ueber-mich");
  });

  it("shows the path as typed, decoded, without query and trailing slash", () => {
    expect(displayPath("/bl%C3%B6g/")).toBe("/blög");
    expect(displayPath("/Blog?x=1")).toBe("/Blog");
    expect(displayPath("/%E0%A4%A")).toBe("/%E0%A4%A");
    expect(displayPath("/" + "a".repeat(200))).toHaveLength(120);
  });
});

describe("destinations", () => {
  it("come from the real routes: every sitemap page is one", () => {
    const hrefs = new Set(destinations.map((d) => d.href));
    for (const { url } of sitemap())
      expect(hrefs).toContain(new URL(url).pathname);
  });

  it("include the home sections, posts, projects and the 2001 page", () => {
    const hrefs = destinations.map((d) => d.href);
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/#arbeit",
        "/#kontakt",
        "/2001",
        "/zeitmaschine",
        ...featuredProjects.map((p) => `/projekte/${p.slug}`),
        ...listPosts().map((p) => `/blog/${p.slug}`),
      ]),
    );
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("suggest", () => {
  it.each([
    ["/blgo", "/blog"],
    ["/impresum", "/impressum"],
    ["/zeitmaschiene", "/zeitmaschine"],
    ["/projekte/fuleivo", "/projekte/fuelivo"],
    ["/fuelivo", "/projekte/fuelivo"],
    ["/datenschtuz", "/datenschutz"],
    ["/Blog", "/blog"],
    ["/impressum.html", "/impressum"],
    ["/kontakt", "/#kontakt"],
    ["/ueber-mich", "/#ueber"],
    ["/projekte", "/#arbeit"],
    ["/2010", "/2001"],
  ])("corrects %s to %s", (path, href) => {
    expect(meant(path)).toBe(href);
  });

  it("finds every blog post by its slug with a typo", () => {
    for (const { slug } of listPosts()) {
      const typo = slug.slice(0, -2) + slug.at(-1) + slug.at(-2);
      expect(meant(`/blog/${typo}`)).toBe(`/blog/${slug}`);
    }
  });

  it("gives up on addresses that look like nothing", () => {
    expect(meant("/xqzv")).toBeNull();
    expect(meant("/wp-admin/setup-config")).toBeNull();
    expect(meant("/")).toBeNull();
  });

  it("never suggests the page the path already is", () => {
    expect(meant("/blog")).not.toBe("/blog");
  });
});

describe("align", () => {
  /** The corrected word, with each typed letter that moved there. */
  function moves(from: string, to: string) {
    const { map, keep, used } = align(from, to);
    return {
      gone: [...from].filter((_, i) => map[i] === -1).join(""),
      bad: [...from].filter((_, i) => !keep[i]).join(""),
      fresh: [...to].filter((_, j) => !used.has(j)).join(""),
    };
  }

  it("moves a swapped letter instead of deleting and retyping it", () => {
    expect(moves("/blgo", "/blog")).toEqual({ gone: "", bad: "o", fresh: "" });
  });

  it("adds missing letters and drops extra ones", () => {
    expect(moves("/impresum", "/impressum")).toEqual({
      gone: "",
      bad: "",
      fresh: "s",
    });
    expect(moves("/zeitmaschiene", "/zeitmaschine")).toEqual({
      gone: "e",
      bad: "e",
      fresh: "",
    });
  });

  it("keeps everything when nothing is wrong", () => {
    const { keep, map } = align("/blog", "/blog");
    expect(keep.every(Boolean)).toBe(true);
    expect(map).toEqual([0, 1, 2, 3, 4]);
  });
});
