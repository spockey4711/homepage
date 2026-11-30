// The QR code on /hallo, built on the server while the page prerenders: no client
// library, the browser only gets an inline SVG path.

import { encode } from "uqr";

import { site } from "@/config/site";

/** What the code on /hallo encodes: the plain home page, nothing appended. */
export const halloQrPayload = new URL(site.url).origin;

/** The quiet zone the QR standard asks for, in modules, on every side. */
export const QR_QUIET_ZONE = 4;

export interface QrSvg {
  /** Modules per side, quiet zone included: the SVG viewBox is 0 0 size size. */
  size: number;
  /** One path of all dark modules, one unit per module, rows merged into runs. */
  path: string;
  /** Dark modules, quiet zone included; true = dark. For tests and decoding. */
  modules: boolean[][];
}

/**
 * Encodes `text` as a QR code with medium error correction (raised to the most the
 * chosen version allows) and the full quiet zone, so phone cameras find it at once.
 */
export function qrSvg(text: string): QrSvg {
  const { data, size } = encode(text, {
    ecc: "M",
    boostEcc: true,
    border: QR_QUIET_ZONE,
  });
  let path = "";
  data.forEach((row, y) => {
    let x = 0;
    while (x < size) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < size && row[x]) x++;
      path += `M${start} ${y}h${x - start}v1h${start - x}z`;
    }
  });
  return { size, path, modules: data };
}
