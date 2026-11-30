"use client";

import { useEffect } from "react";

import { followSystem } from "@/lib/a11y/settings";

/** Keeps the settings the visitor has not touched in step with the system. */
export function A11ySync() {
  useEffect(() => followSystem(), []);
  return null;
}
