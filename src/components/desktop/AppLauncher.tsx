"use client";

import type { ReactNode } from "react";

import { useShell, type AppId } from "@/components/os/os-context";

/** A desktop icon that opens one of the OS apps (trash, browser). */
export function AppLauncher({
  app,
  label,
  className,
  children,
}: {
  app: AppId;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { openApp, openApps } = useShell();
  return (
    <button
      type="button"
      className={["icon", className].filter(Boolean).join(" ")}
      aria-haspopup="dialog"
      aria-expanded={openApps.includes(app)}
      aria-label={label}
      onClick={() => openApp(app)}
    >
      {children}
    </button>
  );
}
