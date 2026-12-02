import type { Metadata } from "next";

import { LegalDocument } from "@/components/content/LegalDocument";
import { imprint } from "@/content/legal";
import { pageMetadata } from "@/lib/seo/metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: imprint.title,
    description: imprint.description,
    path: "/impressum",
  });
}

export default function ImpressumPage() {
  return <LegalDocument page={imprint} />;
}
