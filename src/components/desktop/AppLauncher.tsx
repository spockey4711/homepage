"use client";

import type { ReactNode } from "react";

import { useShell, type AppId } from "@/components/os/os-context";

/** A button that opens one of the OS apps, e.g. "Über ywOS" in the footer. */
export function AppButton({
  app,
  label,
  className,
  children,
}: {
  app: AppId;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const { openApp, openApps } = useShell();
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-expanded={openApps.includes(app)}
      aria-label={label}
      onClick={(e) => {
        // Safari does not focus a tapped button; the window gives focus back to it.
        e.currentTarget.focus({ preventScroll: true });
        openApp(app, e.currentTarget);
      }}
    >
      {children}
    </button>
  );
}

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
  return (
    <AppButton
      app={app}
      label={label}
      className={["icon", className].filter(Boolean).join(" ")}
    >
      {children}
    </AppButton>
  );
}
