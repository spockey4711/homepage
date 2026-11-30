import { site } from "@/config/site";
import { umamiConfig } from "@/lib/analytics/umami";

/**
 * The self-hosted, cookieless Umami tag (src/lib/analytics/umami.ts), or
 * nothing when analytics is not configured. A plain deferred script rendered
 * on the server, no client component. What it collects is in the
 * Datenschutzerklärung (src/content/legal.ts, "Webanalyse mit Umami").
 * data-domains limits counting to the public host: the same image also runs
 * on beta.yannikwuenker.de (docs/DEPLOY.md), whose visits must not count.
 */
export function Analytics() {
  const config = umamiConfig();
  if (!config) return null;
  return (
    <script
      defer
      src={config.src}
      data-website-id={config.websiteId}
      data-domains={new URL(site.url).hostname}
    />
  );
}
