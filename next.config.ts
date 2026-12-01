import type { NextConfig } from "next";

import { legacyRedirects } from "./src/config/legacy-redirects";
import { ROLE_PARAM, ROLE_REWRITE_VALUE } from "./src/content/rollen";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Only this site may frame its pages (the 2001 browser window does).
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Partial prerendering (docs/adr/0006): the OS is a static shell, the
  // training numbers stream in per request from the Strava cache.
  cacheComponents: true,
  // Off on purpose: in 16.4 it embeds a second copy of the route's payload in
  // every HTML response (+36 KB gzip on /, measurably later FCP and LCP), and
  // unknown slugs would get the App Shell with a 200 instead of a 404.
  partialPrefetching: false,
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Addresses of the earlier sites on this domain (src/config/legacy-redirects.ts).
  // 301 rather than Next's 308: the classic permanent redirect every crawler and
  // old client knows.
  async redirects() {
    return legacyRedirects.map((r) => ({ ...r, statusCode: 301 }));
  },
  async rewrites() {
    return {
      // "Benutzer wechseln" (docs/adr/0007): `/?als=<id>` serves the prerendered
      // desktops of that role, the address stays as it is. Before the filesystem,
      // since "/" itself is a page.
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "query", key: ROLE_PARAM, value: ROLE_REWRITE_VALUE }],
          destination: "/als/:rolle",
        },
      ],
      // The early-web easter egg is a static page under public/2001.
      afterFiles: [
        { source: "/2001", destination: "/2001/index.html" },
        // Where iOS and older crawlers look for the touch icon without a <link>;
        // Next serves src/app/apple-icon.png at /apple-icon.png.
        { source: "/apple-touch-icon.png", destination: "/apple-icon.png" },
        {
          source: "/apple-touch-icon-precomposed.png",
          destination: "/apple-icon.png",
        },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The CV PDFs keep their names across updates (links elsewhere point at them):
      // an hour in browsers and at Cloudflare, then revalidate. Next's default for
      // public/ is max-age=0; nginx passes this through.
      {
        source: "/lebenslauf/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
