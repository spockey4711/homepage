import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { A11yFilters } from "@/components/os/A11yFilters";
import { Analytics } from "@/components/os/Analytics";
import { Apps } from "@/components/os/Apps";
import { BootScreen } from "@/components/os/BootScreen";
import { CatKeeper } from "@/components/os/Cat";
import { Footer } from "@/components/os/Footer";
import { HeadScriptFallback } from "@/components/os/HeadScriptFallback";
import { OsProvider } from "@/components/os/os-context";
import { SkipLink } from "@/components/os/SkipLink";
import { Wallpaper } from "@/components/os/Wallpaper";
import { WerkbankNotes } from "@/components/werkbank/WerkbankNotes";
import { homeTitle, osLabel, site } from "@/config/site";
import { a11yBootScript } from "@/lib/a11y/settings";
import { bootScript } from "@/lib/boot/boot-script";
import { feedAlternate } from "@/lib/seo/blog-metadata";
import { baseOpenGraph } from "@/lib/seo/metadata";
import { phaseBootScript } from "@/lib/time/phase-boot";
import { PHASE_THEME_COLOR } from "@/lib/time/theme-color";
import { ShellChrome } from "@/shells";
import { ActiveShellProvider } from "@/shells/active-shell";

import "@/styles/fonts.css";
import "@/styles/tokens.css";
import "@/styles/schatten.css";
import "@/styles/base.css";
import "@/styles/apps.css";
import "@/styles/belegung.css";
import "@/styles/pages.css";
import "@/styles/not-found.css";
import "@/styles/boot.css";
import "@/styles/werkbank.css";
import "@/shells/desktop/shell.css";
import "@/shells/mobile/shell.css";
// After the shells: the blog's window and page restyle their generic window rules.
import "@/styles/blog.css";
// Last: the visitor's display settings override the phase and shell styles.
import "@/styles/a11y.css";

const SHELL_END_ID = "shell-end";

// Each font is split into a preloaded core (ASCII, German letters, the site's punctuation)
// and a rest that loads only for other characters (scripts/font-subsets.py, HOME-5). Both
// files form one family through font-family and unicode-range, as Google Fonts does it.
// The ranges are the ones the script prints for each file. Bricolage, the display face,
// leaves the code symbols of ASCII to its rest (HOME-69).
const bricolage = localFont({
  src: "../fonts/bricolage-grotesque-latin-core.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
  // Its fallback faces live in src/styles/fonts.css, scaled per width.
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "bricolage" },
    { prop: "font-stretch", value: "75% 100%" },
    {
      prop: "unicode-range",
      value:
        "U+20-22, U+25-29, U+2C-3B, U+3F, U+41-5B, U+5D, U+61-7A, U+7E, U+A0, U+A7, U+A9, U+B7, U+C4, U+D6, U+DC, U+DF, U+E4, U+E9, U+F6, U+FC, U+2018-201A, U+201C-201E, U+2026, U+20AC",
    },
  ],
});

const bricolageRest = localFont({
  src: "../fonts/bricolage-grotesque-latin-rest.woff2",
  weight: "200 800",
  style: "normal",
  // Unused as such; set on <html> so the face's CSS ships.
  variable: "--font-bricolage-rest",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "bricolage" },
    { prop: "font-stretch", value: "75% 100%" },
    {
      prop: "unicode-range",
      value:
        "U+23-24, U+2A-2B, U+3C-3E, U+40, U+5C, U+5E-60, U+7B-7D, U+A1-A3, U+A5-A6, U+A8, U+AA-AC, U+AE-B6, U+B8-C3, U+C5-D5, U+D7-DB, U+DD-DE, U+E0-E3, U+E5-E8, U+EA-F5, U+F7-FB, U+FD-FF, U+102, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308-309, U+323, U+2002, U+2009, U+200B, U+2013-2014, U+2022, U+2032-2033, U+2039-203A, U+2044, U+2122, U+2191, U+2193, U+2212",
    },
  ],
});

const instrument = localFont({
  src: "../fonts/instrument-sans-latin-core.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-instrument",
  display: "swap",
  declarations: [
    { prop: "font-family", value: "instrument" },
    { prop: "font-stretch", value: "75% 100%" },
    {
      prop: "unicode-range",
      value:
        "U+20-7E, U+A0, U+A7, U+A9, U+B7, U+C4, U+D6, U+DC, U+DF, U+E4, U+E9, U+F6, U+FC, U+2018-201A, U+201C-201E, U+2026, U+20AC",
    },
  ],
});

const instrumentRest = localFont({
  src: "../fonts/instrument-sans-latin-rest.woff2",
  weight: "400 700",
  style: "normal",
  // Unused as such; set on <html> so the face's CSS ships.
  variable: "--font-instrument-rest",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "instrument" },
    { prop: "font-stretch", value: "75% 100%" },
    {
      prop: "unicode-range",
      value:
        "U+A1-A3, U+A5, U+A8, U+AA-AB, U+AE-B0, U+B4, U+B6, U+B8, U+BA-BB, U+BF-C3, U+C5-D5, U+D7-DB, U+DD-DE, U+E0-E3, U+E5-E8, U+EA-F5, U+F7-FB, U+FD-FF, U+102, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2022, U+2039-203A, U+2122, U+2191, U+2193, U+2212",
    },
  ],
});

// Instrument Sans Italic, only for <em> in blog posts (src/styles/blog.css): emphasis in
// running text needs a real italic, a slanted roman reads as a mistake. Not preloaded;
// the browser fetches the file only when a post shows an <em>. Declared here, not in the
// blog, so its few lines of CSS ship in the global stylesheet: a separate chunk would be
// preloaded whenever the router prefetches a blog link and then sit unused (HOME-69).
const instrumentItalic = localFont({
  src: "../fonts/instrument-sans-italic-latin.woff2",
  weight: "400 700",
  style: "italic",
  variable: "--font-instrument-italic",
  display: "swap",
  preload: false,
  // Until it loads, <em> falls back to the roman body face (blog.css), no metric
  // adjusted Arial needed.
  adjustFontFallback: false,
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: homeTitle,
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
  // Name under the icon on an iOS home screen, like short_name in the manifest. Only
  // the title: Next's appleWebApp would also mark the site as a standalone web app.
  other: { "apple-mobile-web-app-title": site.osName },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The day phase's wall colour; the boot script switches it to the current phase
  // before the first paint (src/lib/time/theme-color.ts).
  themeColor: PHASE_THEME_COLOR.day,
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
      className={`${bricolage.variable} ${bricolageRest.variable} ${instrument.variable} ${instrumentRest.variable} ${instrumentItalic.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* No first paint before the static shell is parsed (#shell-end). A slow or
            cold response arrives in parts, and Chromium paints whatever it has: a
            short page. The wallpaper's blobs sit at percentages of the page height,
            so they jumped once the rest arrived (CLS up to 1, HOME-124, HOME-145).
            The training holes stream in after the marker and do not wait. */}
        <link rel="expect" href={`#${SHELL_END_ID}`} blocking="render" />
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
        <HeadScriptFallback />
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
        {/* Last element of the static shell, see the expect link in <head>. */}
        <span id={SHELL_END_ID} hidden />
      </body>
    </html>
  );
}
