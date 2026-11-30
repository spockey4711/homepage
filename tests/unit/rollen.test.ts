import { describe, expect, it } from "vitest";

import { FEATURED_SLUGS, finderEntries } from "@/content/projects";
import {
  DEFAULT_ROLE,
  getRole,
  isRoleId,
  orderBy,
  ROLE_IDS,
  ROLE_REWRITE_VALUE,
  roleFromSearch,
  roleHref,
  roles,
} from "@/content/rollen";
import { isPlaceholder } from "@/lib/content/placeholder";

import nextConfig from "../../next.config";

describe("roles", () => {
  it("defines every role once, in ROLE_IDS order", () => {
    expect(roles.map((r) => r.id)).toEqual([...ROLE_IDS]);
  });

  it("keeps the default role exactly like the home page before roles", () => {
    const role = getRole(DEFAULT_ROLE);
    expect(role.spaces).toEqual(["arbeit", "dateien", "ueber"]);
    expect(role.projects).toEqual([...FEATURED_SLUGS]);
    expect(role.finderFirst).toEqual([]);
  });

  it("names every desktop once and only real projects and Finder entries", () => {
    const names = new Set(finderEntries.map((e) => e.name));
    for (const r of roles) {
      expect([...r.spaces].sort(), r.id).toEqual([
        "arbeit",
        "dateien",
        "ueber",
      ]);
      expect([...r.projects].sort(), r.id).toEqual([...FEATURED_SLUGS].sort());
      for (const name of r.finderFirst)
        expect(names.has(name), name).toBe(true);
    }
  });

  it("puts the role's focus first", () => {
    expect(getRole("recruiting").spaces[0]).toBe("ueber");
    expect(getRole("studium").spaces[0]).toBe("dateien");
    expect(getRole("hockey").projects[0]).toBe("hockey-videoanalyse");
  });

  it("has short labels; descriptions stay placeholders until Yannik writes them", () => {
    for (const r of roles) {
      expect(r.label.length, r.id).toBeLessThanOrEqual(12);
      expect(r.hint.length, r.id).toBeLessThanOrEqual(24);
      expect(r.hint, r.id).not.toMatch(/[.!?]$/);
      expect(
        isPlaceholder(r.description) || /[.!?]$/.test(r.description),
        r.id,
      ).toBe(true);
    }
  });
});

describe("role in the URL", () => {
  it("reads ?als=, falling back to the default role", () => {
    expect(roleFromSearch("?als=recruiting")).toBe("recruiting");
    expect(roleFromSearch("?zeit=12:00&als=hockey")).toBe("hockey");
    expect(roleFromSearch("?als=chef")).toBe(DEFAULT_ROLE);
    expect(roleFromSearch("")).toBe(DEFAULT_ROLE);
    expect(isRoleId("studium")).toBe(true);
    expect(isRoleId(null)).toBe(false);
  });

  it("links to a role and keeps the other parameters", () => {
    expect(roleHref("recruiting")).toBe("/?als=recruiting");
    expect(roleHref("hockey", "?zeit=22%3A30&als=studium")).toBe(
      "/?zeit=22%3A30&als=hockey",
    );
    expect(roleHref(DEFAULT_ROLE, "?als=studium")).toBe("/");
    expect(roleHref(DEFAULT_ROLE, "?als=studium&zeit=12%3A00")).toBe(
      "/?zeit=12%3A00",
    );
  });

  it("rewrites ?als= for every role but the default to its prerendered page", async () => {
    const rewrites = await nextConfig.rewrites!();
    if (Array.isArray(rewrites)) throw new Error("expected rewrite phases");
    const rule = rewrites.beforeFiles?.[0];
    expect(rule).toMatchObject({ source: "/", destination: "/als/:rolle" });
    expect(rule?.has).toEqual([
      { type: "query", key: "als", value: ROLE_REWRITE_VALUE },
    ]);
    const re = new RegExp(`^${ROLE_REWRITE_VALUE}$`);
    for (const id of ROLE_IDS)
      expect(re.test(id), id).toBe(id !== DEFAULT_ROLE);
    expect(re.test("recruitingx")).toBe(false);
  });
});

describe("orderBy", () => {
  it("moves the named items first and keeps the rest in order", () => {
    const items = ["a", "b", "c", "d"];
    expect(orderBy(items, (x) => x, ["c", "a"])).toEqual(["c", "a", "b", "d"]);
    expect(orderBy(items, (x) => x, [])).toEqual(items);
    expect(orderBy(items, (x) => x, ["z"])).toEqual(items);
  });
});
