import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { Analytics } from "@/components/os/Analytics";
import { Apps } from "@/components/os/Apps";
import { BootScreen } from "@/components/os/BootScreen";
import { Footer } from "@/components/os/Footer";
import { OsProvider } from "@/components/os/os-context";
import { Wallpaper } from "@/components/os/Wallpaper";
import { osLabel, osSignature, site } from "@/config/site";
import { bootScript } from "@/lib/boot/boot-script";
import { phaseBootScript } from "@/lib/time/phase-boot";
import { getTrainingSummary } from "@/lib/training";
import { ShellChrome } from "@/shells";
import { ActiveShellProvider } from "@/shells/active-shell";

import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/apps.css";
import "@/styles/pages.css";
import "@/styles/boot.css";
import "@/shells/desktop/shell.css";
import "@/shells/mobile/shell.css";

// Every page shows the training load from the Strava cache file (src/lib/training).
// Pages stay static and re-render at most every five minutes, so "heute" and
// "gestern" stay right, and on the next visit after a sync (src/app/api/strava).
export const revalidate = 300;

const bricolage = localFont({
  src: "../fonts/bricolage-grotesque-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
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
    type: "website",
    locale: "de_DE",
    siteName: osSignature,
    title: site.owner,
    description: site.description,
  },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  const training = await getTrainingSummary();
  return (
    <html
      lang="de"
      className={`${bricolage.variable} ${instrument.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets the time-of-day phase before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: phaseBootScript }} />
        {/* Decides about the mobile loading screen before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* Cookieless Umami, only when configured; deferred, so it never blocks. */}
        <Analytics />
      </head>
      <body>
        <BootScreen />
        <a className="skip" href="#main">
          Zum Inhalt springen
        </a>
        <Wallpaper />
        <ActiveShellProvider>
          <OsProvider>
            <ShellChrome training={training} />
            <div className="desk">
              {children}
              {modal}
              <Apps />
            </div>
            <Footer />
          </OsProvider>
        </ActiveShellProvider>
      </body>
    </html>
  );
}
