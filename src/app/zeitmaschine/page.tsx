import type { Metadata } from "next";

import { ZeitPage, zeitMetadata } from "@/components/zeitmaschine/ZeitPage";
import { zeitVersions } from "@/content/zeitmaschine";

const first = zeitVersions[0]!;

export function generateMetadata(): Promise<Metadata> {
  return zeitMetadata(first);
}

/** The time machine starts at the oldest version. */
export default function ZeitmaschinePage() {
  return <ZeitPage version={first} />;
}
