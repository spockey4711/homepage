import { KuerzelKeys } from "@/components/kuerzel/KuerzelKeys";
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

/** Desktop only: the wallpaper follows the mouse, the keyboard shortcuts work. */
function DesktopBehaviors() {
  return (
    <>
      <WallpaperFollow />
      <KuerzelKeys />
    </>
  );
}

export const desktopShell: ShellDefinition = {
  id: "desktop",
  media: SHELL_MEDIA.desktop,
  capabilities: SHELL_CAPABILITIES.desktop,
  Chrome: DesktopChrome,
  Behaviors: DesktopBehaviors,
};
