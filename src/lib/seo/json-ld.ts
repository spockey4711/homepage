// Structured data (schema.org JSON-LD) for the home page: who runs the site and the
// site itself. Facts only, all read from src/config/site.ts and src/content/profile.ts;
// nothing here that is not already on the page.

import type { Graph, PersonLeaf, WebSiteLeaf } from "schema-dts";

import { contact, osLabel, site, siteDescription } from "@/config/site";
import { job, school, university } from "@/content/profile";
import { absoluteUrl } from "@/lib/seo/metadata";

const home = absoluteUrl("/");
const personId = `${home}#person`;
const websiteId = `${home}#website`;

export const person = {
  "@type": "Person",
  "@id": personId,
  name: site.owner,
  url: home,
  jobTitle: job.title,
  worksFor: { "@type": "ResearchOrganization", name: job.employer },
  affiliation: { "@type": "CollegeOrUniversity", name: university.name },
  alumniOf: { "@type": "HighSchool", name: school.name },
  address: {
    "@type": "PostalAddress",
    addressLocality: site.city,
    addressCountry: "DE",
  },
  sameAs: [contact.github.href, contact.linkedin.href],
} as const satisfies PersonLeaf;

export const website = {
  "@type": "WebSite",
  "@id": websiteId,
  url: home,
  name: site.owner,
  alternateName: osLabel,
  description: siteDescription,
  inLanguage: site.locale,
  author: { "@id": personId },
  publisher: { "@id": personId },
} as const satisfies WebSiteLeaf;

export const homeJsonLd: Graph = {
  "@context": "https://schema.org",
  "@graph": [person, website],
};

/** Serialised for a <script type="application/ld+json">; "<" escaped against breaking out. */
export function jsonLdHtml(data: Graph): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
