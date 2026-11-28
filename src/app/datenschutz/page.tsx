import type { Metadata } from "next";

import { LegalDocument } from "@/components/content/LegalDocument";
import { privacy } from "@/content/legal";

export const metadata: Metadata = {
  title: privacy.title,
  description: privacy.description,
  alternates: { canonical: "/datenschutz" },
};

export default function DatenschutzPage() {
  return <LegalDocument page={privacy} />;
}
