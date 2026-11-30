import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Desktops } from "@/components/desktop/Desktops";
import { DEFAULT_ROLE, isRoleId, ROLE_IDS } from "@/content/rollen";

// Served for `/?als=<id>` through the rewrite in next.config.ts (docs/adr/0007). One
// prerendered page per role keeps the home page a static shell: nothing here reads
// searchParams.

export function generateStaticParams() {
  return ROLE_IDS.filter((id) => id !== DEFAULT_ROLE).map((rolle) => ({
    rolle,
  }));
}

// The same desktops as "/" in another order: the home page is the one to index.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function RolePage({ params }: PageProps<"/als/[rolle]">) {
  const { rolle } = await params;
  if (!isRoleId(rolle) || rolle === DEFAULT_ROLE) notFound();
  return <Desktops roleId={rolle} />;
}
