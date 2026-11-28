import type { DockGroup } from "@/lib/os/windows";

/** Clay colour token without the --clay- prefix (src/styles/tokens.css). */
export type ClayColor =
  "coral" | "yellow" | "mint" | "blue" | "rose" | "sand" | "lilac";

export interface DockItem {
  group: DockGroup;
  label: string;
  /** Section or window id on the home page. */
  anchor: string;
  color: ClayColor;
}

/** Main navigation. Shared by every shell; each shell decides how to present it. */
export const dockItems: readonly DockItem[] = [
  { group: "start", label: "Start", anchor: "start", color: "coral" },
  { group: "arbeit", label: "Arbeit", anchor: "arbeit", color: "yellow" },
  { group: "dateien", label: "Dateien", anchor: "dateien", color: "mint" },
  { group: "ueber", label: "Über mich", anchor: "ueber", color: "blue" },
  { group: "kontakt", label: "Kontakt", anchor: "kontakt", color: "rose" },
];

export interface LegalLink {
  label: string;
  href: "/impressum" | "/datenschutz";
}

/** Legal pages, linked from the footer, the system menu and "Wohin?". */
export const legalLinks: readonly LegalLink[] = [
  { label: "Impressum", href: "/impressum" },
  { label: "Datenschutz", href: "/datenschutz" },
];
