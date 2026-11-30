// Addresses of the earlier sites on this domain that have an equivalent page in ywOS.
// Read by next.config.ts, so only relative value imports (no "@/" aliases at runtime)
// and nothing that pulls in images or React.
//
// Sources: Portfolio2-public ("Pressroom", Next.js, live here until ywOS), with its
// English routes under /en and its split sitemap; the Vanilla JS "Webpage" of 2025
// (*.html pages). Pages without an equivalent stay a 404 on purpose: a redirect to an
// unrelated page counts as a soft 404 for search engines. Those were /jetzt, /uses,
// /primitives, the Aurelian, Daily Dashboard, Mail Classifier and Rezepte case studies,
// the blog post "warum-dieses-portfolio", their /en twins and the Webpage's /posts/*.

import { cvPdf } from "./site";

export interface LegacyRedirect {
  readonly source: string;
  readonly destination: string;
}

export const legacyRedirects: readonly LegacyRedirect[] = [
  // Webpage (2025)
  { source: "/index.html", destination: "/" },
  { source: "/blog.html", destination: "/blog" },
  { source: "/impressum.html", destination: "/impressum" },
  { source: "/datenschutz.html", destination: "/datenschutz" },
  { source: "/Lebenslauf12_25.pdf", destination: cvPdf.de },
  // Portfolio2-public: the project index is the desktop itself.
  { source: "/projekte", destination: "/" },
  // Portfolio2-public, English routes: the German page is the same content.
  { source: "/en", destination: "/" },
  { source: "/en/projects", destination: "/" },
  { source: "/en/projects/fuelivo", destination: "/projekte/fuelivo" },
  {
    source: "/en/projects/devblueprint",
    destination: "/projekte/devblueprint",
  },
  { source: "/en/blog", destination: "/blog" },
  { source: "/en/imprint", destination: "/impressum" },
  { source: "/en/privacy", destination: "/datenschutz" },
  // Portfolio2-public split its sitemap; a sitemap submitted back then lands here.
  { source: "/sitemap-index.xml", destination: "/sitemap.xml" },
  { source: "/sitemap/:segment.xml", destination: "/sitemap.xml" },
];
