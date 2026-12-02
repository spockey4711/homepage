import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LegalLine } from "@/components/os/LegalLine";
import { PagesCss } from "@/components/os/RouteCss";
import { HidePill, RouteStyle } from "@/components/os/RouteStyle";
import { SpaceLabel } from "@/components/os/ScrollSpy";
import { DEMO_IDS, demoPage, demos, isDemoId } from "@/content/demos";
import { pageMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return DEMO_IDS.map((demo) => ({ demo }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ demo: string }>;
}): Promise<Metadata> {
  const id = (await params).demo;
  if (!isDemoId(id)) return {};
  return pageMetadata({ title: demos[id].title, path: demoPage(id) });
}

/**
 * A demo as a page: the static build from public/demos framed from this domain, edge to
 * edge on mobile with the back pill where the ywOS pill sits (like the case study), as a
 * window on the desktop. The Finder and "Wohin?" lead here on mobile.
 */
export default async function DemoPage({
  params,
}: {
  params: Promise<{ demo: string }>;
}) {
  const id = (await params).demo;
  if (!isDemoId(id)) notFound();
  const demo = demos[id];
  return (
    <main id="main" className="case-page demo-page">
      <PagesCss />
      <HidePill />
      <RouteStyle shell="mobile" css=".foot { display: none; }" />
      <SpaceLabel label={demo.title} />
      <article className="win demo-win" aria-labelledby="demo-title">
        <div className="win-bar">
          <Link className="shade shade-x" href="/#dateien">
            <span className="sr-only">
              {demo.title} schließen, zurück zum Desktop
            </span>
          </Link>
          <h1 className="win-title" id="demo-title">
            {demo.title}
          </h1>
          <span className="grip" aria-hidden="true" />
          <a
            className="win-meta"
            href={demo.href}
            target="_blank"
            rel="noopener"
          >
            Im eigenen Tab öffnen
          </a>
        </div>
        <div className="demo">
          <div className="demo-view">
            <iframe src={demo.href} title={demo.title} />
          </div>
        </div>
      </article>
      {/* The footer is hidden on the phone: its legal links stay one tap away. */}
      <LegalLine className="demo-legal only-mobile" />
      <Link className="cs-back only-mobile" href="/#dateien">
        Zurück
      </Link>
    </main>
  );
}
