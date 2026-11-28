"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import type { DockGroup } from "@/lib/os/windows";

import { Cat } from "./Cat";
import { useShell } from "./os-context";
import { useWindow } from "./use-window";

export interface FloatingWindowProps {
  id: string;
  group: DockGroup | null;
  order?: number;
  title: string;
  meta?: ReactNode;
  /** Max width in px. */
  width?: number;
  className?: string;
  bodyClassName?: string;
  onClose(): void;
  closeLabel?: string;
  children: ReactNode;
}

/**
 * A window that opens on top of the desktop (case study, trash, browser, system info).
 * Non-modal like a real OS window: the desktop and the dock stay usable. Focus moves
 * into it on open and back to where it came from on close; Escape closes it.
 */
export function FloatingWindow({
  id,
  group,
  order = 100,
  title,
  meta,
  width,
  className,
  bodyClassName,
  onClose,
  closeLabel,
  children,
}: FloatingWindowProps) {
  const ref = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const win = useWindow({ id, group, order, initialZ: 30 }, ref);
  const { catOn } = useShell();
  const { raise } = win;
  const titleId = `${id}-title`;

  // Open on top of everything else and take focus; give it back on close.
  useEffect(() => {
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => raise(), [raise]);

  const style = {
    "--z": win.z,
    "--dx": `${win.dx}px`,
    "--dy": `${win.dy}px`,
    ...(width ? { "--fw": `${width}px` } : {}),
  } as CSSProperties;

  return (
    <section
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      data-win={id}
      data-opening=""
      className={["win", "fwin", className, win.isFront && "is-front"]
        .filter(Boolean)
        .join(" ")}
      style={style}
      onPointerDown={win.raise}
      onFocus={win.raise}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget)
          e.currentTarget.removeAttribute("data-opening");
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="win-bar" {...win.barHandlers}>
        <button className="shade shade-x" type="button" onClick={onClose}>
          <span className="sr-only">{closeLabel ?? `${title} schließen`}</span>
        </button>
        <h2 className="win-title" id={titleId} ref={titleRef} tabIndex={-1}>
          {title}
        </h2>
        <span className="grip" aria-hidden="true" />
        {meta ? <span className="win-meta">{meta}</span> : null}
        {catOn === id ? <Cat /> : null}
      </div>
      <div className={["fwin-body", bodyClassName].filter(Boolean).join(" ")}>
        {children}
      </div>
    </section>
  );
}
