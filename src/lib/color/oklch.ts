// oklch() from src/styles/tokens.css as sRGB, for places that cannot take oklch: the
// share image renderer (Satori) and the theme-color meta tag.

/** sRGB channels 0 to 255 of `oklch(L% C h)`, clipped to the gamut. */
export function oklchToRgb(
  l: number,
  c: number,
  h: number,
): [number, number, number] {
  const L = l / 100;
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lc = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mc = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sc = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lr = 4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc;
  const lg = -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc;
  const lb = -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc;
  const channel = (x: number) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  };
  return [channel(lr), channel(lg), channel(lb)];
}

/** `oklch(L% C h / alpha)` as `rgb()` or `rgba()`. */
export function oklch(l: number, c: number, h: number, alpha = 1): string {
  const [r, g, b] = oklchToRgb(l, c, h);
  return alpha === 1
    ? `rgb(${r}, ${g}, ${b})`
    : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** `oklch(L% C h)` as `#rrggbb`. */
export function oklchHex(l: number, c: number, h: number): string {
  return `#${oklchToRgb(l, c, h)
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}
