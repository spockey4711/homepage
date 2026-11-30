"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { SHELL_CAPABILITIES, SHELL_MEDIA } from "./config";
import type { ShellCapabilities, ShellId } from "./types";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(SHELL_MEDIA.desktop);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** null on the server and during hydration: no shell-specific behaviour before the client knows. */
function useShellId(): ShellId | null {
  return useSyncExternalStore(
    subscribe,
    () =>
      window.matchMedia(SHELL_MEDIA.desktop).matches ? "desktop" : "mobile",
    () => null,
  );
}

const ActiveShellContext = createContext<ShellId | null>(null);

export function ActiveShellProvider({ children }: { children: ReactNode }) {
  const id = useShellId();
  return (
    <ActiveShellContext.Provider value={id}>
      {children}
    </ActiveShellContext.Provider>
  );
}

export function useActiveShell(): ShellId | null {
  return useContext(ActiveShellContext);
}

/** Before hydration: nothing shell-specific (plain links, no history entries). */
const NONE: ShellCapabilities = {
  dragWindows: false,
  stacking: false,
  shadeWindows: false,
  modalWindows: false,
  historyLayers: false,
  catPerchMinWidth: SHELL_CAPABILITIES.desktop.catPerchMinWidth,
};

export function useShellCapabilities(): ShellCapabilities {
  const id = useActiveShell();
  if (!id) return NONE;
  return SHELL_CAPABILITIES[id];
}

/** Renders children only while the given shell is the active one. */
export function WhenShell({
  id,
  children,
}: {
  id: ShellId;
  children: ReactNode;
}) {
  return useActiveShell() === id ? <>{children}</> : null;
}
