import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { mdxComponents } from "@/components/content/mdx-components";
import { LegalLine } from "@/components/os/LegalLine";
import { PagesCss } from "@/components/os/RouteCss";
import { RouteStyle } from "@/components/os/RouteStyle";
import { site } from "@/config/site";
import { getPage } from "@/lib/content/mdx";
import { halloQrPayload, qrSvg } from "@/lib/hallo/qr";

export const metadata: Metadata = {
  title: "Hallo",
  // Yannik's own tool for meeting people: not in the sitemap, not linked, not indexed.
  robots: { index: false, follow: false },
  alternates: { canonical: "/hallo" },
};

/** "yannikwuenker.de", under the code, for anyone who would rather type. */
const host = new URL(halloQrPayload).host;

/**
 * The phone as a business card: Yannik opens /hallo, the other person scans the code and
 * lands on the home page. Full screen on the wallpaper of the current day phase; menu
 * bar, pill, dock and footer step aside, only Impressum and Datenschutz stay.
 */
export default async function HalloPage() {
  const Greeting = await getPage("hallo");
  const qr = qrSvg(halloQrPayload);
  return (
    <main id="main" className="hallo-page">
      <PagesCss />
      <RouteStyle css=".shell-desktop, .shell-mobile, .foot { display: none; }" />
      <div
        className="hallo-card"
        style={{ "--qr-modules": qr.size } as CSSProperties}
      >
        <h1 className="name hallo-name">{site.owner}</h1>
        <div className="hallo-greeting">
          <Greeting components={mdxComponents} />
        </div>
        <figure className="hallo-qr">
          <svg
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            role="img"
            aria-label={`QR-Code zu ${host}`}
            shapeRendering="crispEdges"
            data-testid="hallo-qr"
            data-payload={halloQrPayload}
          >
            <rect width={qr.size} height={qr.size} className="hallo-qr-bg" />
            <path d={qr.path} className="hallo-qr-fg" />
          </svg>
          <figcaption className="hallo-host">{host}</figcaption>
        </figure>
      </div>
      {/* The site's footer steps aside; its legal links stay (QUALITAET.md, B3). */}
      <footer className="hallo-foot">
        <LegalLine />
      </footer>
    </main>
  );
}
