# homepage (ywOS)

Guidance for AI coding agents (and humans) working in this repo. Applies to any agent.
`CLAUDE.md` is a symlink to this file. Detail lives in [`docs/`](docs/) and [`README.md`](README.md).

## What this is

Yannik Wünker's personal homepage, built as a small desktop OS ("ywOS"): frosted glass on
grain, clay icons, dock, menu bar with Cologne clock and training load, day phases from
Cologne's sun times, a cat, a trash can, a time machine of earlier homepages. Next.js 16
App Router, TypeScript strict, plain CSS with custom properties, pnpm. Design source: the
`yw-os` prototype, kept outside the repo.

## Always

- **Commit after every small fix or task.** One logical change per commit, Conventional
  Commits, imperative summary. No co-author lines.
- **Tasks live in Plane**, project "Homepage" (`HOME`). New work, follow-ups and ideas
  become work items there; move an item to In Progress when you start, note the PR in it,
  and set it to Done once merged.
- **Branch per task**, never commit to `main` directly. Push the branch and open a PR to
  `main`; Yannik merges. Every merge deploys to beta.yannikwuenker.de, production
  follows once Yannik approves the release (docs/DEPLOY.md, section 13).
- **Yannik writes all prose.** Never write or "improve" visible copy in `content/`; keep
  `[...]` placeholders. Facts go into `src/content/*.ts`.
- **No en or em dashes, no emoji** in anything visible. `tests/unit/content.test.ts` enforces it.
- **Never mention the NDA capstone project** by name, client or topic. At most "Capstone-Projekt".
- **Projects:** no paused or abandoned projects, no status labels, no forks or projects on
  someone else's base. Two Finder folders only: `fertig` and `archiv`.
- **The OS name lives only in `src/config/site.ts`** (`osName`, `osVersion`, `osTagline`, kernel).
- **Private notes stay outside the repo:** research, case study question sheets, prototypes
  and moodboard live in Yannik's notes folder. Never add them, never link to them by path.
- English in code, comments and commits; project docs in German.

## Before pushing

```bash
pnpm lint && pnpm typecheck && pnpm test   # then the affected specs (Shared machine)
```

CI is the gate (docs/QUALITAET.md, "CI in zwei Stufen"): a pull request runs every spec on
`desktop` and `mobile` in one day phase; the full matrix (every viewport and day phase,
Firefox, WebKit, deploy tests) runs after the merge and nightly, and a red run opens a
`ci-main` issue. Push early and read the CI result; the full suite and `pnpm check` run on
CI only.

Playwright needs a real Chromium; in a sandboxed agent shell run it outside the sandbox.

## Shared machine

Several agents often work in parallel worktrees on one Mac that must stay usable.

- Run only the specs your change touches, on one project, e.g.
  `pnpm test:e2e tests/e2e/monitor.spec.ts --project=desktop`. `E2E_TIER=pr` gives the
  pull request's scope (one day phase).
- After failures, rerun with `--last-failed` at most once, `--repeat-each` at most 2.
- `pnpm build` and `pnpm test:e2e` wait for a machine-wide lock (`scripts/heavy.sh`,
  needs `brew install flock`). A "waiting for the ... lock" line means another worktree
  is running; wait, do not work around it.
- Local Playwright uses 3 workers (`PW_WORKERS`), stops after 15 failures or 20 minutes.
- Timeouts while `uptime` shows a load above 24 are the machine, not the code: stop and
  report instead of retrying. A test run past 15 minutes is hanging: stop it and report.
- Use your own `E2E_PORT` per worktree; Playwright reuses a server already on that port.

## Architecture in short

- `src/app/layout.tsx`: the OS lives in the root layout and survives navigation.
- `src/app/@modal/(.)projekte/[slug]`: case study as a window over the running OS;
  `src/app/projekte/[slug]`: the same content as a server-rendered page (docs/adr/0001).
- `src/shells/`: desktop and mobile shell behind one `ShellDefinition` (docs/adr/0002).
  Shared OS state is `src/components/os/os-context.tsx`; windows ask
  `useShellCapabilities()` instead of checking media queries.
- Mobile (docs/adr/0005, plan in `docs/MOBIL-FEINPLANUNG.md`): the same DOM, rearranged by
  `src/shells/mobile/shell.css`; the ywOS pill and "Wohin?" replace menu bar and dock.
  Mobile-only additions are small `only-mobile` slots; content is rendered once. Overlays
  add a history entry (`use-history-layer.ts`, apps via `openApp`), so Back closes them.
  Record every departure from the plan under "Abweichungen" in ADR 0005.
- `src/lib/os/windows.ts`: window manager reducer and dock cycling (pure, unit tested).
- `src/lib/time/cologne-clock.ts`: one self-contained factory, also serialised into the
  `<head>` boot script (`phase-boot.ts`). Keep it free of outside references.
- `src/lib/training`: `TrainingSource` interface; the Strava cache once its keys are set
  (`docs/STRAVA.md`), demo data otherwise. Cache Components (docs/adr/0006): the OS is a
  static shell, the training numbers are `<Suspense>` holes read per request through
  `readTrainingSummary()`. Never read training data outside it, the build would bake the
  demo data in. Async file I/O in prerendered code counts as request-time I/O.
- `public/2001/`: the early-web easter egg, static, served at `/2001` via a rewrite.
- Time machine (the old browser): `src/content/zeitmaschine.ts`, screenshots in
  `public/zeitmaschine/`; window on the desktop, page `/zeitmaschine` on mobile. Never
  frame another domain.
- Demos: static builds in `public/demos/<id>` (`src/content/demos.ts`), a window on the
  desktop, the page `/demos/<id>` that frames the build on mobile.

## Engineering standards

- Server Components by default; `"use client"` only at interactive leaves.
- Per-frame updates (drag, cursor typography) write CSS variables via refs, not React state.
- The router keeps left pages in the DOM, hidden by `<Activity>` (docs/adr/0006): look up
  page elements with `byIdOnPage()`, put page-wide CSS in `RouteStyle`, never in a global
  `:root:has(...)` rule.
- Measure every change to the site against `docs/QUALITAET.md` (criteria, reference
  viewports, performance budgets).
- Accessibility: real landmarks and headings, everything reachable without dragging, visible
  focus, `prefers-reduced-motion`, AA contrast in every day phase.
- Read the bundled Next.js docs in `node_modules/next/dist/docs/` before using an API; this
  version differs from older training data.
