import { Dock } from "@/components/os/Dock";
import { MenuBar } from "@/components/os/MenuBar";
import { TrainingLoad } from "@/components/os/TrainingLoad";

import { SHELL_CAPABILITIES, SHELL_MEDIA } from "../config";
import type { ShellDefinition } from "../types";
import { WallpaperFollow } from "./WallpaperFollow";

function DesktopChrome() {
  return (
    <>
      <MenuBar load={<TrainingLoad />} />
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
