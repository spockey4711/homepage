"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { FloatingWindow } from "@/components/os/FloatingWindow";
import { SpaceLabel } from "@/components/os/ScrollSpy";

/** A case study opened from the desktop: a window over the running OS. Closing goes back. */
export function CaseStudyOverlay({ slug, name, children }: { slug: string; name: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <FloatingWindow
      id={`case-${slug}`}
      group="arbeit"
      order={10}
      title={name}
      meta="Case Study"
      width={860}
      className="fwin-case"
      bodyClassName="cs-scroll"
      onClose={() => router.back()}
      closeLabel={`Case Study ${name} schließen`}
    >
      <SpaceLabel label={`Arbeit / ${name}`} />
      {children}
    </FloatingWindow>
  );
}
