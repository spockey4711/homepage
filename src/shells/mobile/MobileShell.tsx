import { Dock } from "@/components/os/Dock";
import { MenuBar } from "@/components/os/MenuBar";

import { SHELL_CAPABILITIES, SHELL_MEDIA } from "../config";
import type { ShellChromeProps, ShellDefinition } from "../types";
import { SheetStack } from "./SheetStack";

// Interim mobile shell: the prototype's homescreen with the same menu bar and dock,
// laid out by mobile/shell.css. To be replaced by a dedicated design (docs/adr/0002).
function MobileChrome({ training }: ShellChromeProps) {
  return (
    <>
      <MenuBar training={training} />
      <Dock />
    </>
  );
}

export const mobileShell: ShellDefinition = {
  id: "mobile",
  media: SHELL_MEDIA.mobile,
  capabilities: SHELL_CAPABILITIES.mobile,
  Chrome: MobileChrome,
  Behaviors: SheetStack,
};
