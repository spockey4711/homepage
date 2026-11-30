import localFont from "next/font/local";

/**
 * Instrument Sans Italic, only for the blog: emphasis in running text needs a real
 * italic, a slanted roman reads as a mistake. Loaded when a post uses it, not before.
 * Family name of its own; the CSS (src/styles/blog.css) picks it for <em>.
 */
export const instrumentItalic = localFont({
  src: "../../fonts/instrument-sans-italic-latin.woff2",
  weight: "400 700",
  style: "italic",
  variable: "--font-instrument-italic",
  display: "swap",
  preload: false,
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});
