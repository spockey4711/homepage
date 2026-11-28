import type { Metadata } from "next";

import { LegalDocument } from "@/components/content/LegalDocument";
import { imprint } from "@/content/legal";

export const metadata: Metadata = {
  title: imprint.title,
  description: imprint.description,
  alternates: { canonical: "/impressum" },
};

export default function ImpressumPage() {
  return <LegalDocument page={imprint} />;
}
