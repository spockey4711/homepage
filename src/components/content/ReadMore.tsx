"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Longer text that mobile shows shortened: only its first paragraph until "Weiterlesen"
 * (mobile/shell.css). The button only shows when there is more than one paragraph; the
 * desktop and a page without script always show everything.
 */
export function ReadMore({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <div
        className={["read-more-text", className].filter(Boolean).join(" ")}
        id={id}
        data-open={open ? "" : undefined}
      >
        {children}
      </div>
      <button
        type="button"
        className="read-more only-mobile"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Weniger anzeigen" : "Weiterlesen"}
      </button>
    </>
  );
}
