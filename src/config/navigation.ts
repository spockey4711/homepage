import type { DockGroup } from "@/lib/os/windows";

export interface DockItem {
  group: DockGroup;
  label: string;
  /** Section or window id on the home page. */
  anchor: string;
  /** Clay colour token without the --clay- prefix. */
  color: "coral" | "yellow" | "mint" | "blue" | "rose";
}

/** Main navigation. Shared by every shell; each shell decides how to present it. */
export const dockItems: readonly DockItem[] = [
  { group: "start", label: "Start", anchor: "start", color: "coral" },
  { group: "arbeit", label: "Arbeit", anchor: "arbeit", color: "yellow" },
  { group: "dateien", label: "Dateien", anchor: "dateien", color: "mint" },
  { group: "ueber", label: "Über mich", anchor: "ueber", color: "blue" },
  { group: "kontakt", label: "Kontakt", anchor: "kontakt", color: "rose" },
];
