# 0001 Case Studies als Fenster: Parallel + Intercepting Routes

Status: angenommen, 2026-11-28

## Kontext

Das OS (Menüleiste, Dock, Fenster, Katze, Tageszeit) soll beim Navigieren erhalten bleiben.
Case Studies brauchen eigene URLs (`/projekte/<slug>`), sollen sich aus dem laufenden OS als
Fenster öffnen und beim Direktaufruf server-gerendert und für Suchmaschinen lesbar sein.

## Entscheidung

- Das OS liegt im Root-Layout (`src/app/layout.tsx`). Zustand (Fenster, Katze, Uhr) lebt in
  `OsProvider`, das Layout wird bei Navigation nicht neu gemountet.
- Parallel Route `@modal` im Root-Layout, darin Intercepting Route `(.)projekte/[slug]`.
  Bei Client-Navigation (Klick auf "Case Study") bleibt die Startseite im `children`-Slot
  stehen, die Case Study erscheint im `@modal`-Slot als schwebendes Fenster
  (`CaseStudyOverlay` -> `FloatingWindow`). Schließen = `router.back()`.
- Direktaufruf oder Reload von `/projekte/<slug>` rendert `src/app/projekte/[slug]/page.tsx`:
  dieselbe `CaseStudyContent`-Komponente als großes Fenster auf der Tapete, mit `h1`,
  eigener Meta-Description und Canonical.
- `@modal/default.tsx`, `@modal/page.tsx` und `@modal/[...catchAll]/page.tsx` geben `null`
  zurück, damit das Fenster bei jeder anderen Navigation verschwindet (Muster aus der
  Next.js-Doku, `node_modules/next/dist/docs/.../parallel-routes.md`, Abschnitt Modals).
- Alle Routen sind statisch (`generateStaticParams`, `dynamicParams = false`).

## Begründung

Intercepting Routes sind genau für "Modal mit eigener URL, Deep Link, Back-Button schließt"
gebaut und halten den Desktop darunter am Leben (gezogene Fenster bleiben, wo sie sind).
Alternativen:

- Client-State-Fenster ohne Routing: keine eigenen URLs, kein SEO.
- `?projekt=`-Query auf `/`: eine Seite für alles, schlechtere Metadaten, Startseite wird dynamisch.
- Eigene Seiten ohne Interception: Navigation wirft den Desktop weg (Fensterpositionen weg).

## Folgen

- Das Fenster ist nicht modal (wie ein echtes OS-Fenster): Dock und Desktop bleiben bedienbar,
  das Dock liegt darüber. Fokus wandert beim Öffnen auf den Titel der Case Study (er
  benennt den Dialog) und beim Schließen zurück, Escape schließt.
- Fenster und Seite sehen gleich aus: "Case Study" in der Leiste, rechts die Meta des
  Projekts, darunter der Projektname als Titel. Inhalt existiert nur einmal
  (`CaseStudyContent`), die Überschriften-Ebene wird pro Kontext gesetzt (`h1` + `h2` auf
  der Seite, `h2` in der Leiste + `h3` + `h4` im Fenster). Beide setzen denselben
  Dokumenttitel (`caseStudyMetadata`). Geprüft in `tests/e2e/case-study.spec.ts`.
