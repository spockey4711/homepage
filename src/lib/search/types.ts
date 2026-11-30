import type { AppId } from "@/components/os/os-context";
import type { ClayColor, LegalLink } from "@/config/navigation";
import type { DemoId } from "@/content/demos";
import type { FeaturedSlug, Folder } from "@/content/projects";

// "Wohin?" (docs/MOBIL-FEINPLANUNG.md, section 4): one flat index of everything a
// visitor can go to, built on the server, searched on the client.

/** Groups of the panel, in display order. */
export const WOHIN_KINDS = [
  "section",
  "document",
  "project",
  "file",
  "program",
  "legal",
] as const;
export type WohinKind = (typeof WOHIN_KINDS)[number];

export type WohinAction =
  /** Scroll to a section of the home page. */
  | { type: "section"; anchor: string }
  /** Open a case study (/projekte/<slug>). */
  | { type: "caseStudy"; slug: FeaturedSlug }
  /** Open the blog's window (/blog). */
  | { type: "blog" }
  /** Leave the site: live site or repository of a Finder entry. */
  | { type: "external"; href: string }
  /** A Finder entry without a page of its own: show it in its folder. */
  | { type: "finder"; folder: Folder }
  /** A document of the site (the CV), opened in a new tab. */
  | { type: "document"; href: string }
  /** Open an OS program (trash, about). Demo windows (src/content/demos.ts) open from the Finder. */
  | {
      type: "app";
      app: Exclude<AppId, "zimmer" | "tageszeit" | "bericht" | "werkbank">;
    }
  /** Another page of the site (legal pages, the time machine, a demo). */
  | {
      type: "page";
      href: LegalLink["href"] | "/zeitmaschine" | `/demos/${DemoId}`;
    };

export interface WohinEntry {
  /** Stable and unique, e.g. "project:fuelivo". */
  id: string;
  kind: WohinKind;
  /** Visible name; matches here rank first and get highlighted. */
  label: string;
  /** Extra search terms (stack, tags, folder), never shown. */
  keywords: readonly string[];
  /** Short hint shown at the end of the row (e.g. "fuelivo.de", "archiv"). */
  detail?: string;
  /** Clay colour of the row's icon. */
  color?: ClayColor;
  /** Glyph of the row's icon; without one it shows the first letter of the label. */
  glyph?: "browser" | "blog" | "bedienung";
  /** Found by the search only, not listed in the resting panel, which must fit a phone. */
  searchOnly?: boolean;
  /** Listed in the panel's small footer row instead of under its kind; search finds it. */
  quiet?: true;
  action: WohinAction;
}

/** A search result: the entry plus the parts of its label to highlight. */
export interface WohinHit {
  entry: WohinEntry;
  /** Half-open [start, end) ranges in `entry.label`, sorted, not overlapping. */
  marks: readonly (readonly [number, number])[];
}
