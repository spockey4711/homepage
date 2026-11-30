// Line glyphs for the clay icons (24x24, stroke via CSS). Decorative: always aria-hidden.

const paths = {
  start: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <path d="M3.5 9h17M7 7h.01" />
    </>
  ),
  arbeit: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="2.5" />
      <path d="M6.5 5.5h11M8.5 3h7" />
    </>
  ),
  dateien: (
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
  ),
  ueber: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
  kontakt: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="M4.5 7l7.5 6 7.5-6" />
    </>
  ),
  cv: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M10 12h5M10 15.5h5" />
    </>
  ),
  github: (
    <>
      <circle cx="7" cy="5.5" r="2" />
      <circle cx="7" cy="18.5" r="2" />
      <circle cx="17" cy="8.5" r="2" />
      <path d="M7 7.5v9M17 10.5c0 4-10 3-10 6" />
    </>
  ),
  linkedin: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <circle cx="9" cy="11" r="2" />
      <path d="M6 16.5c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14.5 10h3M14.5 13.5h3" />
    </>
  ),
  /** Two people: "Benutzer wechseln". */
  benutzer: (
    <>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.6-3 2.7-4.6 5.5-4.6s4.9 1.6 5.5 4.6" />
      <path d="M15 6.4a3 3 0 1 1 0 5.2M16.8 14.6c1.9.5 3.2 2 3.7 4.4" />
    </>
  ),
  /** The micro-pad from above: keys and the dial. "Tastenbelegung". */
  belegung: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M8 9.5h2M12 9.5h2M8 13.5h2M12 13.5h2M8 16.5h6" />
      <circle cx="17.2" cy="9.5" r="1.4" />
    </>
  ),
  /** A figure with open arms: "Bedienungshilfen". */
  bedienung: (
    <>
      <circle cx="12" cy="4.8" r="1.8" />
      <path d="M5 8.6c2.3.8 4.6 1.1 7 1.1s4.7-.3 7-1.1M12 9.7v4.8M12 14.5l-3 5.8M12 14.5l3 5.8" />
    </>
  ),
  trash: (
    <path d="M5 7h14M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 10.5v6.5M14 10.5v6.5" />
  ),
  /** An open book: the blog. */
  blog: (
    <path d="M12 6.8C10 5.2 7.2 4.7 3.5 5.1v13.5c3.7-.4 6.5.1 8.5 1.6 2-1.5 4.8-2 8.5-1.6V5.1c-3.7-.4-6.5.1-8.5 1.7zM12 6.8v13.4" />
  ),
  /** Old browser: a globe with a shooting star, no real brand. */
  browser: (
    <>
      <circle cx="11" cy="13" r="7" />
      <path d="M4 13h14M11 6c-2.2 2-3 4.4-3 7s.8 5 3 7M11 6c2.2 2 3 4.4 3 7s-.8 5-3 7" />
      <path d="M16.5 3.5l4-1M18.5 6l2.5-.5" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export function Glyph({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
