// @vitest-environment node
// The target headers live in deploy/security-headers.json; scripts/uptime.sh
// compares the live site with it. This test keeps the two places that set
// them in step: next.config.ts for the app's headers, the nginx templates for
// everything the app does not set (HSTS, the beta's X-Robots-Tag).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

type HeaderSet = Record<string, string | null>;
type Target = {
  paths: string[];
  httpRedirectStatus: number;
  headers: { all: HeaderSet } & Record<string, HeaderSet>;
};

const root = join(__dirname, "../..");
const target = JSON.parse(
  readFileSync(join(root, "deploy/security-headers.json"), "utf8"),
) as Target;

const vhosts = {
  production: "deploy/nginx/yannikwuenker.de.conf",
  beta: "deploy/nginx/beta.yannikwuenker.de.conf",
} as const;

const lower = (name: string) => name.toLowerCase();

/** Bodies of every `<keyword> ... { ... }` block at the top level of `text`. */
function blocks(text: string, keyword: string): string[] {
  const found: string[] = [];
  const opener = new RegExp(`(^|[\\s;{}])${keyword}\\b[^{;]*\\{`, "g");
  while (opener.exec(text)) {
    let depth = 1;
    let i = opener.lastIndex;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
    }
    found.push(text.slice(opener.lastIndex, i - 1));
    opener.lastIndex = i;
  }
  return found;
}

/** Text of a block without its nested blocks. */
function ownLines(body: string): string {
  let out = "";
  let depth = 0;
  for (const ch of body) {
    if (ch === "{") depth++;
    if (depth === 0) out += ch;
    if (ch === "}") depth--;
  }
  return out;
}

/** add_header directives of one block level, as lower-case name -> value. */
function addHeaders(text: string): Map<string, string> {
  const headers = new Map<string, string>();
  for (const match of text.matchAll(
    /add_header\s+(\S+)\s+"([^"]*)"\s+always;/g,
  )) {
    headers.set(lower(match[1] ?? ""), match[2] ?? "");
  }
  return headers;
}

function readVhost(path: string): string {
  return readFileSync(join(root, path), "utf8").replace(/#.*$/gm, "");
}

async function appHeaders(): Promise<Map<string, string>> {
  const rules = (await nextConfig.headers?.()) ?? [];
  const all = rules.find((rule) => rule.source === "/:path*");
  return new Map(all?.headers.map((h) => [lower(h.key), h.value]) ?? []);
}

describe("deploy/security-headers.json", () => {
  it("defines a header set for every environment with a vhost", () => {
    expect(Object.keys(target.headers).sort()).toEqual(
      ["all", ...Object.keys(vhosts)].sort(),
    );
    expect(target.paths).toContain("/");
    expect(target.httpRedirectStatus).toBe(301);
  });

  it("leaves includeSubDomains and preload out of HSTS", () => {
    // Not every subdomain of the zone serves https yet (docs/DEPLOY.md).
    expect(target.headers.all["Strict-Transport-Security"]).toBe(
      "max-age=31536000",
    );
  });

  it("matches the app's own headers in next.config.ts", async () => {
    const app = await appHeaders();
    for (const [name, value] of Object.entries(target.headers.all)) {
      if (app.has(lower(name))) expect(app.get(lower(name)), name).toBe(value);
    }
    // Everything the app sets is part of the target.
    const targetNames = Object.keys(target.headers.all).map(lower);
    for (const name of app.keys()) expect(targetNames).toContain(name);
  });

  for (const [environment, path] of Object.entries(vhosts)) {
    it(`is set by nginx where the app does not set it (${environment})`, async () => {
      const app = await appHeaders();
      const wanted = { ...target.headers.all, ...target.headers[environment] };
      const fromNginx = Object.entries(wanted).filter(
        ([name]) => !app.has(lower(name)),
      );
      expect(fromNginx.length).toBeGreaterThan(0);

      const servers = blocks(readVhost(path), "server").filter((body) =>
        /listen\s+443\b/.test(body),
      );
      expect(servers.length).toBeGreaterThan(0);
      for (const server of servers) {
        const locations = blocks(server, "location");
        // add_header in a location drops the server-level ones, so every
        // location must carry the full set; a server without locations
        // carries it itself.
        const levels = locations.length > 0 ? locations : [ownLines(server)];
        for (const level of levels) {
          const set = addHeaders(level);
          for (const [name, value] of fromNginx) {
            if (value === null) expect(set.has(lower(name)), name).toBe(false);
            else expect(set.get(lower(name)), `${name} in ${path}`).toBe(value);
          }
        }
      }
    });
  }
});
