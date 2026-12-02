/**
 * How much of the E2E matrix a run covers (docs/QUALITAET.md, "CI in zwei Stufen"),
 * from the environment variable E2E_TIER:
 *   full  every Playwright project and all four day phases. The default, so a local
 *         run and the runs on main, at night and by hand see the whole matrix.
 *   pr    the core for pull requests: the projects in CORE_PROJECTS (Chromium, one
 *         desktop and one phone viewport) and one day phase (tests/support/phases.ts).
 * Read by playwright.config.ts and tests/support/phases.ts; nothing else should look at
 * the tier, so a test never skips itself by hand.
 */
export type Tier = "pr" | "full";

/** The Playwright projects a "pr" run keeps. */
export const CORE_PROJECTS: readonly string[] = ["desktop", "mobile"];

export function parseTier(value: string | undefined): Tier {
  if (value === undefined || value === "" || value === "full") return "full";
  if (value === "pr") return "pr";
  throw new Error(`E2E_TIER must be "pr" or "full", got "${value}"`);
}

export const E2E_TIER: Tier = parseTier(process.env.E2E_TIER);
