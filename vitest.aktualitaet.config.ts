// The weekly due check of time-bound facts (tests/aktualitaet/faellig.test.ts,
// docs/QUALITAET.md, K5): `pnpm test:aktualitaet`. Kept apart from vitest.config.ts so
// `pnpm test` and the pull request gate never run it.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/aktualitaet/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
