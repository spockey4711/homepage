import type { ShellCapabilities, ShellId } from "./types";

/**
 * Media query per shell, the single source for the breakpoint (docs/adr/0005).
 * Desktop needs room for overlapping windows: at least 1024 x 600 (iPad landscape and
 * 1366 x 768 laptops with ~630 px of viewport get the desktop, iPad portrait does not).
 * Every top-level @media in src/shells/<id>/shell.css starts with this head (desktop may
 * narrow it with "and ...", mobile refines by nesting); tests/unit/shell-media.test.ts.
 */
export const SHELL_MEDIA: Record<ShellId, string> = {
  desktop: "(width >= 1024px) and (height >= 600px)",
  // Range syntax instead of max-width: 1023.98px, so fractional viewports (browser zoom)
  // never fall into a gap where neither shell applies.
  mobile: "(width < 1024px), (height < 600px)",
};

/** Inside the mobile shell: from this width the layout may use two columns. */
export const MOBILE_WIDE_MEDIA = "(width >= 600px)";

/** `sizes` for responsive images, derived from the shell breakpoint. */
export const IMAGE_SIZES = {
  /**
   * Work window or card: half the desktop; on mobile the card's width inside its
   * padding as measured: 100vw - 52px, two columns from 600px at 50vw - 62px, 450px
   * on a short screen of desktop width. "100vw" made phones fetch the next larger
   * width (HOME-122).
   */
  work: `${SHELL_MEDIA.desktop} 50vw, (width >= 1024px) 450px, ${MOBILE_WIDE_MEDIA} calc(50vw - 62px), calc(100vw - 52px)`,
  /** Hero shot of a case study: fixed column on the desktop. */
  caseStudy: `${SHELL_MEDIA.desktop} 820px, 100vw`,
} as const;

export const SHELL_CAPABILITIES: Record<ShellId, ShellCapabilities> = {
  desktop: {
    dragWindows: true,
    stacking: true,
    shadeWindows: true,
    modalWindows: false,
    historyLayers: false,
    catPerchMinWidth: 220,
  },
  mobile: {
    dragWindows: false,
    stacking: false,
    shadeWindows: false,
    modalWindows: true,
    historyLayers: true,
    // Mobile perches are small: the ledge by the clock chip (72) and the card tabs
    // (66 for "Kit" up to 192). The cat is 58 wide and sits 6 px from the right end.
    catPerchMinWidth: 64,
  },
};
