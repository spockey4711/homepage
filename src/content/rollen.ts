// "Benutzer wechseln" (docs/adr/0007): each role arranges the same desktops differently.
// The role lives only in the URL (`/?als=<id>`), never in a cookie or web storage.
// next.config.ts imports this file for its rewrite, so it has type imports only.

import type { IconName } from "@/components/os/icons";
import type { ClayColor } from "@/config/navigation";
import type { FeaturedSlug } from "@/content/projects";

export const ROLE_IDS = ["neugierig", "recruiting", "studium", "hockey"] as const;
export type RoleId = (typeof ROLE_IDS)[number];

/** The role without `?als=`: the home page exactly as before. */
export const DEFAULT_ROLE: RoleId = "neugierig";

/** Query parameter that carries the role. */
export const ROLE_PARAM = "als";

/** Desktops after "Home", which always comes first. */
export type SpaceId = "arbeit" | "dateien" | "ueber";

export interface Role {
  id: RoleId;
  /** Name on the login screen. Short and neutral. */
  label: string;
  /** What comes first, as a short neutral label (no sentence). */
  hint: string;
  /** One sentence for the login screen, by Yannik. */
  description: string;
  /** Clay colour of the avatar. */
  color: ClayColor;
  /** Glyph on the avatar (docs/ICONS.md). */
  glyph: IconName;
  /** Order of the desktops after "Home". */
  spaces: readonly [SpaceId, SpaceId, SpaceId];
  /** Order of the project windows on "Arbeit"; the first one gets the big slot. */
  projects: readonly FeaturedSlug[];
  /** Finder entries (by name) moved to the top of their folder, in this order. */
  finderFirst: readonly string[];
}

export const roles: readonly Role[] = [
  {
    id: "neugierig",
    label: "Neugierig",
    hint: "Alles",
    description: "Für alle, die einfach mal reinschauen wollen.",
    color: "coral",
    glyph: "neugierig",
    spaces: ["arbeit", "dateien", "ueber"],
    projects: ["fuelivo", "devblueprint", "hockey-videoanalyse", "micro-pad", "iw-patentdaten"],
    finderFirst: [],
  },
  {
    id: "recruiting",
    label: "Recruiting",
    hint: "Werdegang, Case Studies",
    description: "Für alle, die mich vielleicht ins Team holen wollen.",
    color: "blue",
    glyph: "recruiting",
    spaces: ["ueber", "arbeit", "dateien"],
    projects: ["iw-patentdaten", "fuelivo", "devblueprint", "hockey-videoanalyse", "micro-pad"],
    finderFirst: ["Patentdaten am IW"],
  },
  {
    id: "studium",
    label: "Studium",
    hint: "Projekte, Stack",
    description:
      "Für alle aus der Uni, die sehen wollen, was ich neben dem Studium baue.",
    color: "yellow",
    glyph: "studium",
    spaces: ["dateien", "arbeit", "ueber"],
    projects: ["hockey-videoanalyse", "devblueprint", "micro-pad", "fuelivo", "iw-patentdaten"],
    finderFirst: [],
  },
  {
    id: "hockey",
    label: "Hockey",
    hint: "Videoanalyse, Training",
    description:
      "Für alle aus dem Verein, die sehen wollen, wie wir unsere Spiele analysieren.",
    color: "mint",
    glyph: "hockey",
    spaces: ["arbeit", "ueber", "dateien"],
    projects: ["hockey-videoanalyse", "fuelivo", "devblueprint", "micro-pad", "iw-patentdaten"],
    finderFirst: ["Hockey-Videoanalyse"],
  },
];

export function isRoleId(value: string | null | undefined): value is RoleId {
  return (ROLE_IDS as readonly string[]).includes(value ?? "");
}

export function getRole(id: RoleId): Role {
  return roles.find((r) => r.id === id)!;
}

/** The role in a query string; unknown or missing values mean the default role. */
export function roleFromSearch(search: string): RoleId {
  const value = new URLSearchParams(search).get(ROLE_PARAM);
  return isRoleId(value) ? value : DEFAULT_ROLE;
}

/**
 * Link to the home page as a role, keeping the other parameters of `search` (e.g.
 * `?zeit=`). The default role drops `als`, so its link is the plain home page.
 */
export function roleHref(id: RoleId, search = ""): string {
  const params = new URLSearchParams(search);
  if (id === DEFAULT_ROLE) params.delete(ROLE_PARAM);
  else params.set(ROLE_PARAM, id);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

/** Items in the role's order; items it does not name keep their order after them. */
export function orderBy<T>(
  items: readonly T[],
  key: (item: T) => string,
  first: readonly string[],
): T[] {
  const rank = (item: T) => {
    const i = first.indexOf(key(item));
    return i === -1 ? first.length : i;
  };
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.i - b.i)
    .map(({ item }) => item);
}

/** Rewrite condition for next.config.ts: `/?als=<id>` serves the prerendered `/als/<id>`. */
export const ROLE_REWRITE_VALUE = `(?<rolle>${ROLE_IDS.filter((id) => id !== DEFAULT_ROLE).join("|")})`;
