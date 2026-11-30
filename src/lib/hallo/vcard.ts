// The contact card behind "Kontakt sichern" on /hallo (served at /hallo/kontakt.vcf).
// Only facts from src/config/site.ts: name, home page, mail, GitHub, LinkedIn. No phone
// number, no address. vCard 3.0, the version every address book imports (RFC 2426).

import { contact, site } from "@/config/site";

export const VCARD_PATH = "/hallo/kontakt.vcf";
export const VCARD_CONTENT_TYPE = "text/vcard; charset=utf-8";
/** ASCII only, so the header needs no RFC 5987 encoding. */
export const VCARD_FILENAME = "Yannik-Wuenker.vcf";

/** Escapes a TEXT value: backslash, comma, semicolon and line breaks (RFC 2426, 4). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
    .replace(/\r\n|\r|\n/g, "\\n");
}

const encoder = new TextEncoder();

/**
 * Folds a content line after at most 75 octets (RFC 2425, 5.8.1): the continuation
 * starts with a space. Never splits a UTF-8 character.
 */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (octets + size > limit) {
      parts.push(current);
      current = "";
      octets = 0;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Splits "Yannik Wünker" into given and family name at the last space. */
function nameParts(fullName: string): { given: string; family: string } {
  const at = fullName.lastIndexOf(" ");
  if (at < 0) return { given: "", family: fullName };
  return { given: fullName.slice(0, at), family: fullName.slice(at + 1) };
}

/** A labelled URL: grouped with X-ABLabel, which Apple and Google Contacts show. */
function labelledUrl(group: string, label: string, url: string): string[] {
  return [`${group}.URL:${url}`, `${group}.X-ABLabel:${escapeText(label)}`];
}

export function buildVCard(): string {
  const { given, family } = nameParts(site.owner);
  const mail = contact.mail.href.replace(/^mailto:/, "");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeText(family)};${escapeText(given)};;;`,
    `FN:${escapeText(site.owner)}`,
    `EMAIL;TYPE=INTERNET:${mail}`,
    ...labelledUrl("item1", "Homepage", new URL(site.url).origin),
    ...labelledUrl("item2", contact.github.label, contact.github.href),
    ...labelledUrl("item3", contact.linkedin.label, contact.linkedin.href),
    "END:VCARD",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
