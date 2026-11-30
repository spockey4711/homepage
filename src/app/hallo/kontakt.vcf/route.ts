import {
  buildVCard,
  VCARD_CONTENT_TYPE,
  VCARD_FILENAME,
} from "@/lib/hallo/vcard";

/** "Kontakt sichern" on /hallo. Built from site config only, so it prerenders. */
export function GET() {
  return new Response(buildVCard(), {
    headers: {
      "Content-Type": VCARD_CONTENT_TYPE,
      "Content-Disposition": `attachment; filename="${VCARD_FILENAME}"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
