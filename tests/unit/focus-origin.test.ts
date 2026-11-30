import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { focusOrigin, trackFocusOrigin } from "@/components/os/focus-origin";

function button(name: string) {
  const b = document.createElement("button");
  b.textContent = name;
  document.body.append(b);
  return b;
}

function press(el: Element) {
  el.dispatchEvent(new Event("pointerdown", { bubbles: true }));
}

describe("focusOrigin", () => {
  let stop: () => void;
  beforeEach(() => {
    stop = trackFocusOrigin();
  });
  afterEach(() => {
    stop();
    document.body.replaceChildren();
  });

  it("is the focused element", () => {
    const a = button("a");
    a.focus();
    expect(focusOrigin()).toBe(a);
  });

  it("stays the opener after it was blurred to <body>", () => {
    const pill = button("pill");
    pill.focus();
    pill.blur();
    expect(document.activeElement).toBe(document.body);
    expect(focusOrigin()).toBe(pill);
  });

  it("forgets an opener that left the page", () => {
    const row = button("row");
    row.focus();
    row.remove();
    expect(focusOrigin()).toBeNull();
  });

  it("is unknown after a press that did not move focus (Safari)", () => {
    const a = button("a");
    const link = button("link");
    a.focus();
    a.blur();
    press(link);
    expect(focusOrigin()).toBeNull();
  });

  it("keeps the focused element when it is pressed again", () => {
    const pill = button("pill");
    pill.focus();
    press(pill);
    pill.blur();
    expect(focusOrigin()).toBe(pill);
  });
});
