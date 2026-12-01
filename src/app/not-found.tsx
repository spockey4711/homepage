import type { Metadata } from "next";

import { LazyCatCorrection } from "@/components/not-found/LazyCatCorrection";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import { osLabel } from "@/config/site";
import { buildDestinations } from "@/lib/not-found/destinations";

// Absolute: a 404 from notFound() in a dynamic route skips the layout's title template.
export const metadata: Metadata = {
  title: { absolute: `Nicht gefunden · ${osLabel}` },
};

/**
 * Every missing address (status 404): the big 404 whose zero is the sleeping cat. She
 * corrects typos against the real routes; the address itself is only known in the
 * browser, so the server hands over the list and the client does the rest.
 */
export default function NotFound() {
  return (
    <main id="main" className="nf-page">
      <SpaceLabel label="Nicht gefunden" />
      <LazyCatCorrection destinations={buildDestinations()} />
    </main>
  );
}
