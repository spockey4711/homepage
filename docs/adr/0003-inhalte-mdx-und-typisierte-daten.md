# 0003 Inhalte: MDX für Yanniks Texte, TypeScript für Fakten

Status: angenommen, 2026-11-28

## Entscheidung

- **Texte, die Yannik schreibt**, liegen als MDX unter `content/` (Case Studies mit
  YAML-Frontmatter, Intro, Über mich, Kontakt). Ein Absatz, der nur aus `[...]` besteht, wird
  als gelb gestrichelter Platzhalter gerendert. Yannik überschreibt ihn einfach.
- **Fakten** (Stack, Jahre, Links, Bilder, Ordner) liegen typisiert in `src/content/*.ts`.
  So gibt es jede Angabe genau einmal; das Frontmatter enthält nur, was nur die Case Study
  braucht (Zeitraum, Kennzahlen, Teaser, Meta-Description).
- MDX wird zur Build-Zeit mit `@mdx-js/mdx` (`evaluate`) in Server Components kompiliert
  (`src/lib/content/mdx.ts`), Frontmatter mit `gray-matter` gelesen und mit `zod` geprüft.
  Kein Client-JS für Inhalte.
- Bilder werden aus `assets/` statisch importiert (`next/image` mit bekannten Maßen, kein
  Layout-Sprung, automatische AVIF/WebP-Varianten). `assets/` bleibt die einzige Quelle.
- Jede Case Study folgt einem Gerüst aus `##`-Abschnitten in fester Reihenfolge: Problem,
  Meine Rolle, Produktentscheidungen, Architektur, Technische Herausforderungen, Ergebnis,
  Learnings (`CASE_STUDY_SECTIONS` in `src/lib/content/mdx.ts`). Weitere Abschnitte dürfen
  dazukommen. Kennzahlen und Projekt-Tags zeigen Wirkung, keine Commit- oder Zeilenzahlen;
  beides prüft `tests/unit/content.test.ts`.
- `tests/unit/content.test.ts` prüft alle sichtbaren Texte (Daten, MDX, 2001-Seite): keine
  Halbgeviert- und Geviertstriche, keine Emoji, kein NDA-Projekt, Projektregeln (nur
  fertig/archiv, keine Forks, keine Statusangaben).

## Verworfen

- `@next/mdx` mit dynamischem Import: braucht Plugin-Konfiguration für Turbopack und liefert
  Frontmatter nur über zusätzliche Remark-Plugins.
- `next-mdx-remote`: nicht mehr gepflegt.
- Texte als TS-Objekte (wie portfolio-garage): unbequem zum Schreiben.
