"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useShellCapabilities } from "@/shells/active-shell";

/** Key in history.state that marks an entry as belonging to an overlay layer. */
export const LAYER_KEY = "__ywLayer";

let nextId = 0;

/** The layer whose history entry is the current one, or null. */
export function currentLayer(): string | null {
  const state: unknown = window.history.state;
  if (state && typeof state === "object" && LAYER_KEY in state) {
    return String((state as Record<string, unknown>)[LAYER_KEY]);
  }
  return null;
}

/**
 * Adds a history entry for a new layer without changing the URL (Next.js keeps its
 * router state in that entry, see the bundled docs on pushState), or takes over the
 * current entry with `replace`. Returns the layer's id. Call it from an event handler,
 * never from an effect, so Strict Mode and re-renders never add a second entry.
 */
export function pushLayer(replace = false): string {
  const id = `layer-${++nextId}`;
  const state = { [LAYER_KEY]: id };
  if (replace) window.history.replaceState(state, "");
  else window.history.pushState(state, "");
  return id;
}

/** Whether the layer `id` lies above the current history entry (Back has left it). */
export function isLayerLeft(id: string): boolean {
  const now = currentLayer();
  if (now === null) return true;
  return layerNumber(now) < layerNumber(id);
}

function layerNumber(id: string): number {
  return Number(id.slice(id.indexOf("-") + 1)) || 0;
}

export interface HistoryLayer {
  isOpen: boolean;
  /**
   * Opens the layer. With history layers it adds a history entry without changing the URL
   * (Next.js keeps its router state in that entry, see the bundled docs on pushState);
   * `replace` takes over the current entry instead, for a layer that replaces another.
   */
  open(options?: { replace?: boolean }): void;
  /** Closes the layer; with history layers by going back, so the entry disappears too. */
  close(): void;
  /** Closes without touching history, for when its entry is or will be replaced. */
  release(): void;
}

/**
 * Open/closed state of an overlay (Wohin panel, sheets, mobile case study) that Back
 * closes when the shell has `historyLayers` (mobile). On the desktop it is plain state.
 * `onClose` runs whenever the layer closes, however that happened (focus restoration).
 *
 * The entry is pushed in the event handler, not in an effect, so Strict Mode and
 * re-renders never add a second one.
 */
export function useHistoryLayer(onClose?: () => void): HistoryLayer {
  const { historyLayers } = useShellCapabilities();
  const [isOpen, setIsOpen] = useState(false);
  const idRef = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const finish = useCallback(() => {
    idRef.current = null;
    setIsOpen(false);
    onCloseRef.current?.();
  }, []);

  const open = useCallback(
    (options?: { replace?: boolean }) => {
      if (historyLayers && idRef.current === null) {
        idRef.current = pushLayer(options?.replace);
      }
      setIsOpen(true);
    },
    [historyLayers],
  );

  const close = useCallback(() => {
    const id = idRef.current;
    // popstate then finishes the layer.
    if (id !== null && currentLayer() === id) window.history.back();
    else finish();
  }, [finish]);

  const release = useCallback(() => finish(), [finish]);

  // Back (button, gesture, keyboard) left the entry: close.
  useEffect(() => {
    if (!isOpen) return;
    function onPopState() {
      const id = idRef.current;
      if (id !== null && currentLayer() !== id) finish();
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isOpen, finish]);

  // Unmounted while open (e.g. the route changed): do not leave a dead entry behind.
  useEffect(
    () => () => {
      const id = idRef.current;
      if (id !== null && currentLayer() === id) window.history.back();
    },
    [],
  );

  return { isOpen, open, close, release };
}
