/** Text in square brackets, e.g. "[Intro, 1-2 Sätze, Yannik]", is a placeholder Yannik still writes. */
export function isPlaceholder(text: string): boolean {
  const t = text.trim();
  return t.length > 2 && t.startsWith("[") && t.endsWith("]");
}
