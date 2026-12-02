import type { Metadata } from "next";

import { LegalDocument } from "@/components/content/LegalDocument";
import { privacy } from "@/content/legal";
import { pageMetadata } from "@/lib/seo/metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: privacy.title,
    description: privacy.description,
    path: "/datenschutz",
  });
}

export default function DatenschutzPage() {
  return <LegalDocument page={privacy} />;
}
