import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ZeitPage, zeitMetadata } from "@/components/zeitmaschine/ZeitPage";
import { ZEIT_IDS, getZeitVersion } from "@/content/zeitmaschine";

export const dynamicParams = false;

/** Every version but the first, which lives at /zeitmaschine itself. */
export function generateStaticParams() {
  return ZEIT_IDS.slice(1).map((version) => ({ version }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ version: string }>;
}): Promise<Metadata> {
  const v = getZeitVersion((await params).version);
  return v ? zeitMetadata(v) : {};
}

export default async function ZeitVersionPage({
  params,
}: {
  params: Promise<{ version: string }>;
}) {
  const v = getZeitVersion((await params).version);
  if (!v || v.id === ZEIT_IDS[0]) notFound();
  return <ZeitPage version={v} />;
}
