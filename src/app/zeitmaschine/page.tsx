import type { Metadata } from "next";

import { ZeitPage, zeitMetadata } from "@/components/zeitmaschine/ZeitPage";
import { zeitVersions } from "@/content/zeitmaschine";

const first = zeitVersions[0]!;

export const metadata: Metadata = zeitMetadata(first);

/** The time machine starts at the oldest version. */
export default function ZeitmaschinePage() {
  return <ZeitPage version={first} />;
}
