import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LAYER_KEY, useHistoryLayer } from "@/components/os/use-history-layer";
import { SHELL_CAPABILITIES } from "@/shells/config";
import type { ShellCapabilities } from "@/shells/types";

let capabilities: ShellCapabilities = SHELL_CAPABILITIES.mobile;

vi.mock("@/shells/active-shell", () => ({
  useShellCapabilities: () => capabilities,
}));

function layerOf(state: unknown): unknown {
  return state && typeof state === "object"
    ? (state as Record<string, unknown>)[LAYER_KEY]
    : undefined;
}

describe("useHistoryLayer with history layers (mobile)", () => {
  let startLength: number;

  beforeEach(() => {
    capabilities = SHELL_CAPABILITIES.mobile;
    window.history.replaceState({ start: true }, "");
    startLength = window.history.length;
  });

  it("adds one history entry on open and goes back on close", async () => {
    const onClose = vi.fn();
    const { result } = renderHook(() => useHistoryLayer(onClose));
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    expect(window.history.length).toBe(startLength + 1);
    expect(layerOf(window.history.state)).toMatch(/^layer-/);
    expect(window.location.pathname).toBe("/");

    // Opening again while open adds nothing.
    act(() => result.current.open());
    expect(window.history.length).toBe(startLength + 1);

    act(() => result.current.close());
    await waitFor(() => expect(result.current.isOpen).toBe(false));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.history.state).toEqual({ start: true });
  });

  it("closes when the browser goes back", async () => {
    const onClose = vi.fn();
    const { result } = renderHook(() => useHistoryLayer(onClose));
    act(() => result.current.open());
    act(() => window.history.back());
    await waitFor(() => expect(result.current.isOpen).toBe(false));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hands its entry over to a layer that replaces it", async () => {
    const panel = renderHook(() => useHistoryLayer());
    const sheet = renderHook(() => useHistoryLayer());
    act(() => panel.result.current.open());
    const length = window.history.length;

    act(() => {
      panel.result.current.release();
      sheet.result.current.open({ replace: true });
    });
    expect(panel.result.current.isOpen).toBe(false);
    expect(sheet.result.current.isOpen).toBe(true);
    expect(window.history.length).toBe(length);

    // Back from the sheet lands on the page, not in the panel.
    act(() => sheet.result.current.close());
    await waitFor(() => expect(sheet.result.current.isOpen).toBe(false));
    expect(window.history.state).toEqual({ start: true });
  });

  it("closes without going back when its entry was replaced (route change)", () => {
    const back = vi.spyOn(window.history, "back");
    const { result } = renderHook(() => useHistoryLayer());
    act(() => result.current.open());
    window.history.replaceState({ route: "/projekte/fuelivo" }, "");
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
    expect(back).not.toHaveBeenCalled();
    back.mockRestore();
  });

  it("removes its entry when unmounted while open", async () => {
    const { result, unmount } = renderHook(() => useHistoryLayer());
    act(() => result.current.open());
    unmount();
    await waitFor(() => expect(window.history.state).toEqual({ start: true }));
  });

  it("ignores back navigation inside a deeper layer", async () => {
    const outer = renderHook(() => useHistoryLayer());
    const inner = renderHook(() => useHistoryLayer());
    act(() => outer.result.current.open());
    act(() => inner.result.current.open());
    act(() => window.history.back());
    await waitFor(() => expect(inner.result.current.isOpen).toBe(false));
    expect(outer.result.current.isOpen).toBe(true);
    act(() => outer.result.current.close());
    await waitFor(() => expect(outer.result.current.isOpen).toBe(false));
  });
});

describe("useHistoryLayer without history layers (desktop)", () => {
  beforeEach(() => {
    capabilities = SHELL_CAPABILITIES.desktop;
  });
  afterEach(() => {
    capabilities = SHELL_CAPABILITIES.mobile;
  });

  it("is plain state and never touches history", () => {
    const push = vi.spyOn(window.history, "pushState");
    const back = vi.spyOn(window.history, "back");
    const onClose = vi.fn();
    const { result } = renderHook(() => useHistoryLayer(onClose));
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
    push.mockRestore();
    back.mockRestore();
  });
});
