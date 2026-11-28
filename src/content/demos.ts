/**
 * Interactive demos served as static builds from public/demos/ on this domain.
 * Desktop opens them in an ywOS window (iframe), mobile as a full page.
 */
export const demos = {
  /** Built in the zimmer-3d repo with `npm run build:showcase`, copied from its dist-showcase/. */
  zimmer: { title: "Zimmer 3D", href: "/demos/zimmer/index.html" },
} as const;

export type DemoId = keyof typeof demos;
