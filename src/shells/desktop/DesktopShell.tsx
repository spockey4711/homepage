import { Dock } from "@/components/os/Dock";
import { MenuBar } from "@/components/os/MenuBar";

import { SHELL_CAPABILITIES, SHELL_MEDIA } from "../config";
import type { ShellChromeProps, ShellDefinition } from "../types";
import { WallpaperFollow } from "./WallpaperFollow";

function DesktopChrome({ training }: ShellChromeProps) {
  return (
    <>
      <MenuBar training={training} />
      <Dock />
    </>
  );
}

export const desktopShell: ShellDefinition = {
  id: "desktop",
  media: SHELL_MEDIA.desktop,
  capabilities: SHELL_CAPABILITIES.desktop,
  Chrome: DesktopChrome,
  Behaviors: WallpaperFollow,
};
