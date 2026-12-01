/**
 * What the start page loads by its first HTML response, read from the build output
 * (scripts/check-budgets.mts, docs/QUALITAET.md "Performance-Budgets"). Pure, so the
 * parsing is unit tested; the script reads the files and compresses them.
 */

export type AssetKind = "js" | "css" | "fonts";

export interface PageAssets {
  /** Script chunks the browser runs: every `<script src>` except `noModule` ones. */
  js: string[];
  /** Render-blocking stylesheets. */
  css: string[];
  /** Fonts preloaded through the `Link` header or a `<link rel="preload">`. */
  fonts: string[];
}

const TAG = /<(script|link)\b[^>]*>/gi;
const ATTR = /([\w-]+)(?:="([^"]*)")?/g;

function attributes(tag: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const [, name, value] of tag.slice(1, -1).matchAll(ATTR)) {
    if (name) attrs.set(name.toLowerCase(), value ?? "");
  }
  return attrs;
}

/** Only files of the build itself (`/_next/static/...`), never other origins. */
function ownStatic(url: string | undefined): string | null {
  if (!url?.startsWith("/_next/static/")) return null;
  return url.split(/[?#]/)[0] ?? null;
}

function linkHeaderFonts(header: string): string[] {
  return header
    .split(/,(?=\s*<)/)
    .filter((part) => /rel="?preload"?/.test(part) && /as="?font"?/.test(part))
    .map((part) => ownStatic(/<([^>]+)>/.exec(part)?.[1]))
    .filter((url): url is string => url !== null);
}

/**
 * Collects the static files a prerendered page pulls in: its scripts, stylesheets and
 * preloaded fonts, each once. Images are left out: lazy loading makes their bytes at
 * the load event depend on timing, not on the build.
 */
export function pageAssets(html: string, linkHeader = ""): PageAssets {
  const found: Record<AssetKind, Set<string>> = {
    js: new Set(),
    css: new Set(),
    fonts: new Set(linkHeaderFonts(linkHeader)),
  };
  for (const [tag, name] of html.matchAll(TAG)) {
    const attrs = attributes(tag);
    if (name?.toLowerCase() === "script") {
      const src = ownStatic(attrs.get("src"));
      if (src && !attrs.has("nomodule")) found.js.add(src);
      continue;
    }
    const rel = attrs.get("rel");
    const href = ownStatic(attrs.get("href"));
    if (!href) continue;
    if (rel === "stylesheet") found.css.add(href);
    if (rel === "preload" && attrs.get("as") === "font") found.fonts.add(href);
  }
  return {
    js: [...found.js],
    css: [...found.css],
    fonts: [...found.fonts],
  };
}

export interface BudgetResult {
  kind: AssetKind;
  bytes: number;
  budget: number;
  ok: boolean;
}

/** Compares measured bytes per kind with the budgets; a missing budget is an error. */
export function compareBudgets(
  measured: Record<AssetKind, number>,
  budgets: Record<AssetKind, number>,
): BudgetResult[] {
  return (Object.keys(measured) as AssetKind[]).map((kind) => {
    const budget = budgets[kind];
    if (typeof budget !== "number") {
      throw new Error(`No budget for ${kind} in budgets.json`);
    }
    const bytes = measured[kind];
    return { kind, bytes, budget, ok: bytes <= budget };
  });
}
