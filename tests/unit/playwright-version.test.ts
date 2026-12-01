// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// CI picks the Playwright container image from this script's output
// (.github/workflows/ci.yml, job "playwright"). If it ever reads a different
// version than the one pnpm installed, the image's browsers would not match
// the test runner.
const script = "scripts/playwright-version.sh";

function run(lockfile?: string): string {
  return execFileSync("sh", lockfile ? [script, lockfile] : [script], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

describe("playwright-version.sh", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "pw-version-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("matches the installed @playwright/test", async () => {
    const installed = JSON.parse(
      await readFile("node_modules/@playwright/test/package.json", "utf8"),
    ) as { version: string };
    expect(run()).toBe(installed.version);
  });

  it("fails when the lockfile holds no or several versions", async () => {
    const none = join(dir, "none.yaml");
    await writeFile(none, "packages:\n");
    expect(() => run(none)).toThrow();

    const several = join(dir, "several.yaml");
    await writeFile(
      several,
      "packages:\n  '@playwright/test@1.60.0':\n  '@playwright/test@1.65.1':\n",
    );
    expect(() => run(several)).toThrow();
  });
});
