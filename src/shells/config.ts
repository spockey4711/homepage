import type { ShellCapabilities, ShellId } from "./types";

/** Media query per shell. Must mirror the @media blocks in src/shells/<id>/shell.css. */
export const SHELL_MEDIA: Record<ShellId, string> = {
  desktop: "(min-width: 960px)",
  mobile: "(max-width: 959.98px)",
};

export const SHELL_CAPABILITIES: Record<ShellId, ShellCapabilities> = {
  desktop: { dragWindows: true, stacking: true },
  mobile: { dragWindows: false, stacking: false },
};
