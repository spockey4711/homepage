// Central site configuration. The OS name and version live here and nowhere else:
// menu bar, footer, page titles, metadata and tests all read from this file.

export const site = {
  /** Name of the desktop OS the homepage pretends to be. */
  osName: "ywOS",
  /** Shown as "<osName> <osVersion>". No codename yet (docs/OFFENE-PUNKTE.md). */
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
  description:
    "Yannik Wünker, Köln. Wirtschaftsinformatik an der Uni Köln, Werkstudent am Institut der deutschen Wirtschaft.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://yannikwuenker.de",
  locale: "de-DE",
} as const;

/** "ywOS 1.0" */
export const osLabel = `${site.osName} ${site.osVersion}`;

/** "ywOS 1.0 · personal runtime of Yannik Wünker" */
export const osSignature = `${osLabel} · ${site.osTagline} of ${site.owner}`;

/** "Wünkernel 1.0" */
export const kernelLabel = `${site.kernelName} ${site.kernelVersion}`;

export interface ContactLink {
  readonly label: string;
  /** Visible text of the link. */
  readonly text: string;
  /** null = not available yet, rendered as a visible placeholder. */
  readonly href: string | null;
}

export const contact = {
  mail: {
    label: "Mail",
    text: "mail@yannikwuenker.de",
    href: "mailto:mail@yannikwuenker.de",
  },
  github: {
    label: "GitHub",
    text: "github.com/spockey4711",
    href: "https://github.com/spockey4711",
  },
  linkedin: {
    label: "LinkedIn",
    text: "linkedin.com/in/yannik-wuenker",
    href: "https://www.linkedin.com/in/yannik-wuenker/",
  },
  cv: { label: "Lebenslauf", text: "[PDF folgt]", href: null },
} as const satisfies Record<string, ContactLink>;

/** Behind the trash can. */
export const garageUrl = "https://garage.yannikwuenker.de";
