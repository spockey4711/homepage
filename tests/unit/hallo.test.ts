import jsQR from "jsqr";
import { describe, expect, it } from "vitest";

import { GET } from "@/app/hallo/kontakt.vcf/route";
import sitemap from "@/app/sitemap";
import { contact, site } from "@/config/site";
import { halloQrPayload, QR_QUIET_ZONE, qrSvg } from "@/lib/hallo/qr";
import {
  buildVCard,
  escapeText,
  foldLine,
  VCARD_CONTENT_TYPE,
  VCARD_FILENAME,
} from "@/lib/hallo/vcard";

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

describe("vCard", () => {
  const card = buildVCard();
  const lines = card.split("\r\n");

  it("is a vCard 3.0 with CRLF line endings throughout", () => {
    expect(card.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
    expect(card.endsWith("END:VCARD\r\n")).toBe(true);
    expect(card.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("carries name, home page, mail, GitHub and LinkedIn from the site config", () => {
    expect(lines).toContain("N:Wünker;Yannik;;;");
    expect(lines).toContain(`FN:${site.owner}`);
    expect(lines).toContain(
      `EMAIL;TYPE=INTERNET:${contact.mail.href.replace("mailto:", "")}`,
    );
    expect(lines).toContain(`item1.URL:${new URL(site.url).origin}`);
    expect(lines).toContain(`item2.URL:${contact.github.href}`);
    expect(lines).toContain("item2.X-ABLabel:GitHub");
    expect(lines).toContain(`item3.URL:${contact.linkedin.href}`);
    expect(lines).toContain("item3.X-ABLabel:LinkedIn");
  });

  it("never invents a phone number or an address", () => {
    expect(card).not.toMatch(/^(TEL|ADR|LABEL|GEO)[;:]/m);
  });

  it("keeps every line within 75 octets", () => {
    const enc = new TextEncoder();
    for (const line of lines)
      expect(enc.encode(line).length).toBeLessThanOrEqual(75);
  });

  it("escapes text values", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds long lines with a leading space and never splits a character", () => {
    const long = `NOTE:${"ü".repeat(60)}`;
    const folded = foldLine(long);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts.slice(1)) expect(p.startsWith(" ")).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(long);
    const enc = new TextEncoder();
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
  });

  it("is served as text/vcard to download", async () => {
    const res = GET();
    expect(res.headers.get("content-type")).toBe(VCARD_CONTENT_TYPE);
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="${VCARD_FILENAME}"`,
    );
    expect(await res.text()).toBe(card);
  });
});

describe("/hallo stays out of sight", () => {
  it("is not in the sitemap", () => {
    expect(sitemap().some((e) => e.url.includes("/hallo"))).toBe(false);
  });
});
