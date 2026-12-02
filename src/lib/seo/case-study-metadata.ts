import type { Metadata } from "next";

import { getCaseStudy } from "@/lib/content/mdx";

import { pageMetadata } from "./metadata";
import { caseShareImage } from "./share-images";

/**
 * Metadata of a case study, shared by the full page and the window over the OS: both
 * live at /projekte/<slug>, so the window sets the same document title as the page.
 */
export async function caseStudyMetadata(slug: string): Promise<Metadata> {
  const study = await getCaseStudy(slug);
  if (!study) return {};
  return pageMetadata({
    title: `${study.meta.titel}, Case Study`,
    description: study.meta.beschreibung,
    path: `/projekte/${slug}`,
    imageBase: `/projekte/${slug}`,
    image: await caseShareImage(slug),
  });
}
