# 0004 Abweichungen von DevBlueprint web-nextjs

Status: angenommen, 2026-11-28

Grundlage ist `~/ProgrammierProjekte/pausiert/DevBlueprint/variants/web-nextjs` (Stand 07/2026).
Übernommen: Quality Gate (check-env, lint, typecheck, test, build), Struktur (`src/app`,
`src/components`, `src/lib`, `tests/unit`, `tests/e2e`), ESLint mit Next-Presets und
`import/order`, Prettier, Vitest + Testing Library, Playwright, husky + lint-staged,
`.env.schema` + `scripts/check-env.sh`, `.nvmrc`, AGENTS.md mit CLAUDE.md als Symlink.

| Punkt                                      | DevBlueprint                 | Hier                                                      | Grund                                                                                              |
| ------------------------------------------ | ---------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Next.js                                    | 15, ESLint über `FlatCompat` | 16.4, native Flat-Config-Exporte von `eslint-config-next` | aktuelle stabile Version; `next lint` gibt es nicht mehr                                           |
| Styling                                    | Tailwind + Tokens            | Plain CSS mit Custom Properties (wie Prototyp)            | 1:1-Übernahme des abgenommenen Designs, Tokens bleiben Tokens                                      |
| TypeScript                                 | latest                       | `~6.0`                                                    | typescript-eslint unterstützt TS 7 (Go-Port) noch nicht                                            |
| ESLint                                     | latest                       | `^9`                                                      | Plugins von `eslint-config-next` deklarieren ESLint 10 noch nicht                                  |
| `packageManager`                           | gesetzt                      | weggelassen                                               | pnpm 12 lädt sonst bei jedem Aufruf Plattform-Binaries nach, offline und in der Sandbox bricht das |
| Node                                       | 22                           | 24 (`.nvmrc`)                                             | aktuelles LTS                                                                                      |
| Gate                                       | ohne E2E                     | `pnpm check` = Gate + Playwright gegen den Prod-Build     | Auftrag: ein Befehl prüft alles                                                                    |
| CI, release-please, Dependabot, Dockerfile | dabei                        | noch nicht                                                | kein Remote, kein Deploy in diesem Schritt                                                         |
| Sprache Doku                               | Englisch                     | Projekt-Doku Deutsch, Code und Commits Englisch           | bestehende Doku im Repo ist deutsch, Yannik liest sie                                              |
