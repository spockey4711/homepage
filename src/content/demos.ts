/**
 * Interactive demos served as static builds from public/demos/ on this domain.
 * Desktop opens them in an ywOS window (iframe), mobile as the page /demos/<id>, which
 * frames the same build edge to edge with the back pill (src/app/demos/[demo]).
 */
export const demos = {
  /** Built in the zimmer-3d repo with `npm run build:showcase`, copied from its dist-showcase/. */
  zimmer: { title: "Zimmer 3D", href: "/demos/zimmer/index.html" },
} as const;

export type DemoId = keyof typeof demos;

export const DEMO_IDS = Object.keys(demos) as DemoId[];

export function isDemoId(id: string): id is DemoId {
  return Object.hasOwn(demos, id);
}

/** The page around a demo: /demos/<id> (the static build lives below it). */
export function demoPage(id: DemoId): `/demos/${DemoId}` {
  return `/demos/${id}`;
}
