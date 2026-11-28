import { cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  letterAxes,
  MOUSE_WAVE,
  TOUCH_WAVE,
  type Box,
} from "@/lib/os/name-wave";
import { NameTouch } from "@/shells/mobile/NameTouch";

const box: Box = { left: 100, top: 100, width: 40, height: 60 };
const centre = { x: 120, y: 130 };

describe("letterAxes", () => {
  it("narrows and bolds the letter under the pointer the most", () => {
    expect(letterAxes(centre, box, MOUSE_WAVE)).toEqual({
      wd: "75.0",
      wg: "800",
    });
    expect(letterAxes(centre, box, TOUCH_WAVE)).toEqual({
      wd: "71.0",
      wg: "800",
    });
  });

  it("fades out linearly with the distance", () => {
    const half = { x: centre.x + TOUCH_WAVE.radius / 2, y: centre.y };
    expect(letterAxes(half, box, TOUCH_WAVE)).toEqual({
      wd: "78.5",
      wg: "750",
    });
  });

  it("leaves letters beyond the radius at rest", () => {
    const far = { x: centre.x, y: centre.y + MOUSE_WAVE.radius + 1 };
    expect(letterAxes(far, box, MOUSE_WAVE)).toEqual({
      wd: "90.0",
      wg: "700",
    });
    expect(letterAxes(far, box, TOUCH_WAVE)).toEqual({
      wd: "86.0",
      wg: "700",
    });
  });
});

function Name() {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <div className="win" data-testid="win">
      <span ref={ref}>
        <span className="ch">Y</span>
        <span className="ch">W</span>
      </span>
      <NameTouch letters={ref} />
    </div>
  );
}

function touch(
  target: Element,
  type: string,
  points: { x: number; y: number }[],
) {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, "touches", {
    value: points.map((p) => ({ clientX: p.x, clientY: p.y })),
  });
  target.dispatchEvent(e);
}

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matches && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

describe("NameTouch", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  function letters(container: HTMLElement) {
    return Array.from(container.querySelectorAll<HTMLElement>(".ch"));
  }

  it("writes the axes as CSS variables while a finger is down", () => {
    stubReducedMotion(false);
    const { container, getByTestId } = render(<Name />);
    // jsdom lays nothing out: every letter sits at 0,0, so a touch there hits them fully.
    touch(getByTestId("win"), "touchstart", [{ x: 0, y: 0 }]);
    for (const ch of letters(container)) {
      expect(ch.style.getPropertyValue("--wd")).toBe("71.0");
      expect(ch.style.getPropertyValue("--wg")).toBe("800");
    }
    touch(getByTestId("win"), "touchmove", [{ x: 0, y: 80 }]);
    expect(letters(container)[0]!.style.getPropertyValue("--wg")).toBe("750");
  });

  it("returns to rest when the last finger lifts", () => {
    stubReducedMotion(false);
    const { container, getByTestId } = render(<Name />);
    const win = getByTestId("win");
    touch(win, "touchstart", [{ x: 0, y: 0 }]);
    // A second finger still down keeps the wave.
    touch(win, "touchend", [{ x: 0, y: 0 }]);
    expect(letters(container)[0]!.style.getPropertyValue("--wd")).toBe("71.0");
    touch(win, "touchend", []);
    for (const ch of letters(container)) {
      expect(ch.style.getPropertyValue("--wd")).toBe("");
      expect(ch.style.getPropertyValue("--wg")).toBe("");
    }
    touch(win, "touchstart", [{ x: 0, y: 0 }]);
    touch(win, "touchcancel", []);
    expect(letters(container)[1]!.style.getPropertyValue("--wd")).toBe("");
  });

  it("does nothing with reduced motion", () => {
    stubReducedMotion(true);
    const { container, getByTestId } = render(<Name />);
    touch(getByTestId("win"), "touchstart", [{ x: 0, y: 0 }]);
    for (const ch of letters(container)) {
      expect(ch.style.getPropertyValue("--wd")).toBe("");
    }
  });

  it("stops listening when unmounted", () => {
    stubReducedMotion(false);
    const { container, getByTestId, unmount } = render(<Name />);
    const win = getByTestId("win");
    const chars = letters(container);
    unmount();
    touch(win, "touchstart", [{ x: 0, y: 0 }]);
    expect(chars[0]!.style.getPropertyValue("--wd")).toBe("");
  });
});
