"use client";

import { useShell } from "@/components/os/os-context";

/** The green live chip "baut gerade: ...": opens the workbench. */
export function WerkbankChip({ text }: { text: string }) {
  const { openApp } = useShell();
  return (
    <button
      type="button"
      className="chip chip-live chip-werkbank"
      aria-haspopup="dialog"
      onClick={(e) => openApp("werkbank", e.currentTarget)}
    >
      {text}
      <span className="wb-chip-arrow" aria-hidden="true" />
    </button>
  );
}
