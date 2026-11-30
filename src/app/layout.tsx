import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { A11yFilters } from "@/components/os/A11yFilters";
import { Analytics } from "@/components/os/Analytics";
import { Apps } from "@/components/os/Apps";
import { BootScreen } from "@/components/os/BootScreen";
import { CatKeeper } from "@/components/os/Cat";
import { Footer } from "@/components/os/Footer";
import { OsProvider } from "@/components/os/os-context";
import { SkipLink } from "@/components/os/SkipLink";
import { Wallpaper } from "@/components/os/Wallpaper";
import { WerkbankNotes } from "@/components/werkbank/WerkbankNotes";
import { osLabel, site } from "@/config/site";
import { a11yBootScript } from "@/lib/a11y/settings";
import { bootScript } from "@/lib/boot/boot-script";
import { feedAlternate } from "@/lib/seo/blog-metadata";
import { baseOpenGraph } from "@/lib/seo/metadata";
import { phaseBootScript } from "@/lib/time/phase-boot";
import { ShellChrome } from "@/shells";
import { ActiveShellProvider } from "@/shells/active-shell";

import "@/styles/fonts.css";
import "@/styles/tokens.css";
import "@/styles/schatten.css";
import "@/styles/base.css";
import "@/styles/apps.css";
import "@/styles/belegung.css";
import "@/styles/pages.css";
import "@/styles/boot.css";
import "@/styles/werkbank.css";
import "@/shells/desktop/shell.css";
import "@/shells/mobile/shell.css";
// After the shells: the blog's window and page restyle their generic window rules.
import "@/styles/blog.css";
// Last: the visitor's display settings override the phase and shell styles.
import "@/styles/a11y.css";

const bricolage = localFont({
  src: "../fonts/bricolage-grotesque-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
  // Its fallback faces live in src/styles/fonts.css, scaled per width.
  adjustFontFallback: false,
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});

const instrument = localFont({
  src: "../fonts/instrument-sans-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-instrument",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.owner} · ${osLabel} · ${site.osTagline}`,
    template: `%s · ${osLabel}`,
  },
  description: site.description,
  applicationName: osLabel,
  authors: [{ name: site.owner }],
  openGraph: {
    ...baseOpenGraph,
    title: site.owner,
    description: site.description,
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/", ...feedAlternate },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  return (
    <html
      lang="de"
      className={`${bricolage.variable} ${instrument.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets the time-of-day phase before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: phaseBootScript }} />
        {/* Motion, transparency and contrast from the system before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: a11yBootScript }} />
        {/* Decides about the mobile loading screen before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* Cookieless Umami, only when configured; deferred, so it never blocks. */}
        <Analytics />
      </head>
      <body>
        <BootScreen />
        <SkipLink />
        <Wallpaper />
        <ActiveShellProvider>
          <OsProvider>
            {/* The training load inside streams in per request (docs/adr/0006). */}
            <ShellChrome />
            <div className="desk">
              {children}
              {modal}
              {/* The workbench's commit notes are cached on the server (docs/adr/0006). */}
              <Apps werkbankNotes={<WerkbankNotes />} />
              {/* After the apps, see CatKeeper. */}
              <CatKeeper />
            </div>
            <Footer />
          </OsProvider>
        </ActiveShellProvider>
        <A11yFilters />
      </body>
    </html>
  );
}
