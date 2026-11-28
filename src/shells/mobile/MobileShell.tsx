import { finderEntries } from "@/content/projects";
import { buildWohinIndex } from "@/lib/search/build-index";

import { SHELL_CAPABILITIES, SHELL_MEDIA } from "../config";
import type { ShellDefinition } from "../types";
import { CaseOrigin } from "./CaseOrigin";
import { MobileNav } from "./MobileNav";

// Mobile shell (docs/adr/0005): no menu bar and no dock, only the ywOS pill and the
// "Wohin?" panel. The page content is the same DOM as on the desktop, rearranged by
// mobile/shell.css.
function MobileChrome() {
  return (
    <MobileNav index={buildWohinIndex()} finderCount={finderEntries.length} />
  );
}

export const mobileShell: ShellDefinition = {
  id: "mobile",
  media: SHELL_MEDIA.mobile,
  capabilities: SHELL_CAPABILITIES.mobile,
  Chrome: MobileChrome,
  Behaviors: CaseOrigin,
};
