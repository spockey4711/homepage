import type { TrainingSummary } from "@/lib/training";

import { WhenShell } from "./active-shell";
import { desktopShell } from "./desktop/DesktopShell";
import { mobileShell } from "./mobile/MobileShell";
import type { ShellDefinition } from "./types";

/** All shells, one per form factor. Exactly one is active at a time (by media query). */
export const shells: readonly ShellDefinition[] = [desktopShell, mobileShell];

/**
 * Renders every shell's chrome (server-rendered, so there is no layout shift; CSS hides
 * the inactive one) and mounts the behaviours of the active shell only.
 */
export function ShellChrome({
  training,
}: {
  training: TrainingSummary | null;
}) {
  return (
    <>
      {shells.map(({ id, Chrome, Behaviors }) => (
        <div key={id} className={`shell-${id}`} data-shell={id}>
          <Chrome training={training} />
          {Behaviors ? (
            <WhenShell id={id}>
              <Behaviors />
            </WhenShell>
          ) : null}
        </div>
      ))}
    </>
  );
}
