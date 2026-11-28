import { umamiConfig } from "@/lib/analytics/umami";

/**
 * The self-hosted, cookieless Umami tag (src/lib/analytics/umami.ts), or
 * nothing when analytics is not configured. A plain deferred script rendered
 * on the server, no client component. What it collects is in the
 * Datenschutzerklärung (src/content/legal.ts, "Webanalyse mit Umami").
 */
export function Analytics() {
  const config = umamiConfig();
  if (!config) return null;
  return <script defer src={config.src} data-website-id={config.websiteId} />;
}
