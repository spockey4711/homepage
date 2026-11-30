import jsQR from "jsqr";
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import { site } from "@/config/site";
import { halloQrPayload, QR_QUIET_ZONE, qrSvg } from "@/lib/hallo/qr";

/** Paints the modules into RGBA pixels, `scale` pixels per module, for the decoder. */
function rasterize(modules: boolean[][], scale = 6) {
  const size = modules.length * scale;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dark = modules[Math.floor(y / scale)]?.[Math.floor(x / scale)];
      const v = dark ? 0 : 255;
      pixels.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  return { pixels, size };
}

describe("QR code on /hallo", () => {
  const qr = qrSvg(halloQrPayload);

  it("encodes the plain home page", () => {
    expect(halloQrPayload).toBe(new URL(site.url).origin);
    expect(halloQrPayload).toMatch(/^https:\/\/[^/]+$/);
  });

  it("decodes back to the home page", () => {
    const { pixels, size } = rasterize(qr.modules);
    expect(jsQR(pixels, size, size)?.data).toBe(halloQrPayload);
  });

  it("keeps a quiet zone of four light modules on every side", () => {
    const n = qr.size;
    expect(qr.modules).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < QR_QUIET_ZONE; d++) {
        expect(qr.modules[d]?.[i]).toBe(false);
        expect(qr.modules[n - 1 - d]?.[i]).toBe(false);
        expect(qr.modules[i]?.[d]).toBe(false);
        expect(qr.modules[i]?.[n - 1 - d]).toBe(false);
      }
    }
  });

  it("draws exactly the dark modules as one path", () => {
    let fromPath = 0;
    for (const m of qr.path.matchAll(/h(\d+)/g)) fromPath += Number(m[1]);
    const dark = qr.modules.flat().filter(Boolean).length;
    expect(fromPath).toBe(dark);
  });
});

describe("/hallo stays out of sight", () => {
  it("is not in the sitemap", () => {
    expect(sitemap().some((e) => e.url.includes("/hallo"))).toBe(false);
  });
});
