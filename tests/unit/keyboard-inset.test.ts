import { describe, expect, it } from "vitest";

import { keyboardInset } from "@/shells/mobile/use-keyboard-inset";

describe("keyboardInset", () => {
  it("is the part of the layout viewport the keyboard covers", () => {
    expect(keyboardInset(844, { height: 508, offsetTop: 0 })).toBe(336);
  });

  it("accounts for a visual viewport scrolled down", () => {
    expect(keyboardInset(844, { height: 508, offsetTop: 40 })).toBe(296);
  });

  it("is zero without a keyboard and never negative", () => {
    expect(keyboardInset(844, { height: 844, offsetTop: 0 })).toBe(0);
    expect(keyboardInset(844, { height: 860, offsetTop: 0 })).toBe(0);
  });

  it("rounds to whole pixels", () => {
    expect(keyboardInset(844, { height: 507.6, offsetTop: 0 })).toBe(336);
  });
});
