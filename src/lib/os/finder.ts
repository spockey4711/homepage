import type { Folder } from "@/content/projects";

/** Event that unfolds a folder of the Finder, e.g. for a "Wohin?" hit in it. */
export const OPEN_FOLDER_EVENT = "yw:open-folder";

export function openFolder(folder: Folder): void {
  window.dispatchEvent(new CustomEvent(OPEN_FOLDER_EVENT, { detail: folder }));
}
