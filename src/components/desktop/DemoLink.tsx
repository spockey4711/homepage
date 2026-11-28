"use client";

import type { MouseEvent, ReactNode } from "react";

import { useShell } from "@/components/os/os-context";
import { demoPage, type DemoId } from "@/content/demos";
import { useActiveShell } from "@/shells/active-shell";

/**
 * Link to a demo's page (/demos/<id>). On the desktop a plain click opens the demo in an
 * ywOS window instead; on mobile (and with modifier keys) it stays a link to the page.
 */
export function DemoLink({
  id,
  children,
}: {
  id: DemoId;
  children: ReactNode;
}) {
  const shell = useActiveShell();
  const { openApp } = useShell();
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (shell !== "desktop" || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openApp(id, e.currentTarget);
  }
  return (
    <a href={demoPage(id)} onClick={onClick}>
      {children}
    </a>
  );
}
