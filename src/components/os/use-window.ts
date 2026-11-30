"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";

import { clampOffset, type WindowSpec } from "@/lib/os/windows";
import { useShellCapabilities } from "@/shells/active-shell";

import { useWm } from "./os-context";

export function menuBarHeight(): number {
  return (
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--bar-h"),
    ) || 38
  );
}

/** Registers a window with the window manager and wires raise, shade and drag. */
export function useWindow(
  spec: WindowSpec,
  ref: RefObject<HTMLElement | null>,
) {
  const wm = useWm();
  const caps = useShellCapabilities();
  const { id, group, order, initialZ } = spec;
  const { register, unregister, front, move, shade } = wm;

  useEffect(() => {
    register({ id, group, order, initialZ }, ref.current);
    return () => unregister(id);
  }, [id, group, order, initialZ, ref, register, unregister]);

  const entry = wm.state.windows[id];
  const z = entry?.z ?? initialZ;
  const dx = entry?.dx ?? 0;
  const dy = entry?.dy ?? 0;
  // Where windows do not fold (mobile), a window folded on the desktop shows its body.
  const shaded = caps.shadeWindows && (entry?.shaded ?? false);
  const isFront = wm.state.frontId === id;

  const drag = useRef<{
    x: number;
    y: number;
    dx: number;
    dy: number;
    pointer: number;
  } | null>(null);

  const raise = useCallback(() => {
    if (caps.stacking) front(id);
  }, [caps.stacking, front, id]);

  const onBarPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!caps.dragWindows || e.button !== 0) return;
      if ((e.target as HTMLElement).closest("button, a, input")) return;
      const el = ref.current;
      if (!el) return;
      drag.current = {
        x: e.clientX,
        y: e.clientY,
        dx,
        dy,
        pointer: e.pointerId,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
    },
    [caps.dragWindows, dx, dy, ref],
  );

  const onBarPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      const el = ref.current;
      if (!d || !el || e.pointerId !== d.pointer) return;
      // Per-frame position goes straight to CSS variables; React state only on drop.
      const cur = {
        dx: parseFloat(el.style.getPropertyValue("--dx")) || d.dx,
        dy: parseFloat(el.style.getPropertyValue("--dy")) || d.dy,
      };
      const r = el.getBoundingClientRect();
      const next = clampOffset({
        dx: d.dx + e.clientX - d.x,
        dy: d.dy + e.clientY - d.y,
        baseLeft: r.left - cur.dx,
        baseTop: r.top - cur.dy,
        width: r.width,
        viewportWidth: window.innerWidth,
        menuBarHeight: menuBarHeight(),
      });
      el.style.setProperty("--dx", `${next.dx}px`);
      el.style.setProperty("--dy", `${next.dy}px`);
    },
    [ref],
  );

  const endDrag = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      const el = ref.current;
      if (!d || !el || e.pointerId !== d.pointer) return;
      drag.current = null;
      el.classList.remove("is-dragging");
      move(
        id,
        parseFloat(el.style.getPropertyValue("--dx")) || 0,
        parseFloat(el.style.getPropertyValue("--dy")) || 0,
      );
    },
    [id, move, ref],
  );

  const toggleShade = useCallback(() => {
    if (!caps.shadeWindows) return;
    const el = ref.current;
    const body = el?.querySelector<HTMLElement>(":scope > .win-body");
    // A folded window keeps its place on the desk: the body's height stays reserved
    // below the title bar, so neither this window nor anything around it moves. While
    // it still unfolds, the height from the last fold holds.
    if (!shaded && el && body && body.getAnimations().length === 0)
      el.style.setProperty("--fold-h", getComputedStyle(body).height);
    shade(id);
  }, [caps.shadeWindows, id, ref, shade, shaded]);

  return {
    z,
    dx,
    dy,
    shaded,
    isFront,
    raise,
    toggleShade,
    barHandlers: {
      onPointerDown: onBarPointerDown,
      onPointerMove: onBarPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
