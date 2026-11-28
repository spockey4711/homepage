// Cookieless, self-hosted Umami analytics, as on the previous site
// (Portfolio2-public, lib/config/analytics.ts). The tracking tag loads only
// when both the script URL and the website id are set; without either the
// site makes no analytics request at all.
//
// Both values are public (they appear in the page's <script> tag), so they are
// NEXT_PUBLIC_* and inlined at build time: the Docker image gets them as build
// args (Dockerfile, .github/workflows/ci.yml, docs/DEPLOY.md).

export interface UmamiConfig {
  /** Absolute URL of the tracking script, e.g. "https://analytics.yannikwuenker.de/script.js". */
  src: string;
  /** The Umami website id (UUID) the page views count for. */
  websiteId: string;
}

/**
 * The Umami config when both values are set, else null (analytics off). Blank
 * values count as unset, so a present but empty variable never emits a broken
 * tag. Reads the environment on each call, never at import.
 */
export function umamiConfig(): UmamiConfig | null {
  const src = process.env.NEXT_PUBLIC_UMAMI_SRC?.trim();
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
  return src && websiteId ? { src, websiteId } : null;
}
