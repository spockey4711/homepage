// Central site configuration. The OS name and version live here and nowhere else:
// menu bar, footer, page titles, metadata and tests all read from this file.

import type { CheckedOn } from "@/lib/content/freshness";

export const site = {
  /** Name of the desktop OS the homepage pretends to be. */
  osName: "ywOS",
  /** Shown as "<osName> <osVersion>". No codename yet. */
  osVersion: "1.0",
  /** Title, metadata, footer and the "Über dieses System" window. */
  osTagline: "personal runtime",
  /** Easter egg: the "Über dieses System" window and the mobile loading screen. */
  kernelName: "Wünkernel",
  kernelVersion: "1.0",

  owner: "Yannik Wünker",
  /** Monogram on the logo blob in the menu bar. */
  monogram: "yw",
  city: "Köln",
  /** Field of study; with the city it tells searchers who this is (home page title). */
  field: "Wirtschaftsinformatik",
  /**
   * Yannik's positioning line (HOME-32), written by him. Shown under the name on the
   * start page and as the text of the share images of the home page and the blog.
   */
  positioning: "Ich baue, was mir im Alltag fehlt.",
  /**
   * Meta description, Open Graph description and JSON-LD description of the site.
   * Longer than the positioning line: it names the projects and the field for searchers.
   */
  description:
    "Yannik Wünker aus Köln baut Tools, die er selbst benutzt: Fuelivo für Sporternährung, eine Hockey-Videoanalyse, ein Musikarchiv. Studiert Wirtschaftsinformatik.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://yannikwuenker.de",
  locale: "de-DE",
} as const;

/** "ywOS 1.0" */
export const osLabel = `${site.osName} ${site.osVersion}`;

/** Home page title: "Yannik Wünker · Wirtschaftsinformatik, Köln · ywOS 1.0" */
export const homeTitle = `${site.owner} · ${site.field}, ${site.city} · ${osLabel}`;

/** "ywOS 1.0 · personal runtime of Yannik Wünker" */
export const osSignature = `${osLabel} · ${site.osTagline} of ${site.owner}`;

/** "Wünkernel 1.0" */
export const kernelLabel = `${site.kernelName} ${site.kernelVersion}`;

/**
 * Public web versions of the CV, built in the Lebenslauf repository
 * (`./scripts/build.sh web`) and copied here. Served with a short cache (next.config.ts).
 */
export const cvPdf = {
  de: "/lebenslauf/Lebenslauf-Yannik-Wuenker.pdf",
  en: "/lebenslauf/CV-Yannik-Wuenker.pdf",
} as const;

/** Last check that both CV PDFs are the current ones (docs/QUALITAET.md, K5). */
export const cvPdfChecked: CheckedOn = "2026-11-28";

/** A second, smaller link in the same contact row (the English CV). */
export interface ContactExtra {
  readonly text: string;
  readonly href: string;
  readonly hreflang: string;
  /** Accessible name; contains the visible text. */
  readonly ariaLabel: string;
}

export interface ContactLink {
  readonly label: string;
  /** Visible text of the link. */
  readonly text: string;
  /** null = not available yet, rendered as a visible placeholder. */
  readonly href: string | null;
  /** Accessible name when the visible text alone says too little; contains it. */
  readonly ariaLabel?: string;
  /** Documents open in a new tab. */
  readonly newTab?: boolean;
  readonly extra?: ContactExtra;
}

export const contact = {
  mail: {
    label: "Mail",
    text: "mail@yannikwuenker.de",
    href: "mailto:mail@yannikwuenker.de",
  },
  github: {
    label: "GitHub",
    // Only the handle, like LinkedIn: on a 360 px phone the full address wraps.
    text: "spockey4711",
    href: "https://github.com/spockey4711",
    ariaLabel: "GitHub: github.com/spockey4711",
  },
  linkedin: {
    label: "LinkedIn",
    // Only the handle: the full address does not fit the row on a phone or in the
    // narrow contact window and would break at its hyphen.
    text: "yannik-wuenker",
    href: "https://www.linkedin.com/in/yannik-wuenker/",
    ariaLabel: "LinkedIn: linkedin.com/in/yannik-wuenker",
  },
  cv: {
    label: "Lebenslauf",
    text: "PDF",
    href: cvPdf.de,
    ariaLabel: "Lebenslauf, PDF",
    newTab: true,
    extra: {
      text: "CV (English)",
      href: cvPdf.en,
      hreflang: "en",
      ariaLabel: "CV (English), PDF",
    },
  },
} as const satisfies Record<string, ContactLink>;

/** Behind the trash can. */
export const garageUrl = "https://garage.yannikwuenker.de";
