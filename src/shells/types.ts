import type { ComponentType } from "react";

import type { TrainingSummary } from "@/lib/training";

// A shell is the form-factor specific frame of the OS: menu bar, dock, homescreen
// and how windows behave. Content, project data and OS state (time of day, cat,
// window state) are shared and know nothing about shells. See docs/adr/0002.

export type ShellId = "desktop" | "mobile";

export interface ShellChromeProps {
  training: TrainingSummary | null;
}

export interface ShellCapabilities {
  /** Windows can be dragged by their title bar. */
  dragWindows: boolean;
  /** Windows overlap and are raised on click (z-order matters). */
  stacking: boolean;
}

export interface ShellDefinition {
  id: ShellId;
  /** Media query under which this shell is active. Must mirror src/shells/<id>/shell.css. */
  media: string;
  capabilities: ShellCapabilities;
  /** Persistent chrome around the desk. Server-rendered for every shell, hidden by CSS when inactive. */
  Chrome: ComponentType<ShellChromeProps>;
  /** Client-only behaviour, mounted only while the shell is active. */
  Behaviors?: ComponentType;
}
