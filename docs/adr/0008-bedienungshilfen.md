# 0008 Bedienungshilfen: Anzeige-Einstellungen als Attribute auf `<html>`

Status: angenommen, 2026-11-30

## Kontext

Im Systemmenü gibt es "Bedienungshilfen": Bewegung reduzieren, Transparenz reduzieren,
Kontrast erhöhen, größere Schrift und Farbfilter (Protanopie, Deuteranopie, Tritanopie,
Graustufen). Die ersten drei haben ein Gegenstück im Betriebssystem
(`prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`), das die
Seite schon vorher beachtet hat. Bedingungen: Die Systemeinstellung ist der Startwert, der
Besucher kann sie in beide Richtungen überstimmen, nichts blitzt auf, nichts verschiebt
sich, die Seite bleibt eine statische Hülle (ADR 0006), und jede Einstellung wirkt in jeder
Tageszeit, am Desktop wie mobil.

## Entscheidung

- **Die Attribute auf `<html>` sind die einzige Quelle.** `data-motion` (`reduce`/`full`),
  `data-transparency` (`reduce`/`full`), `data-contrast` (`more`/`normal`), dazu
  `data-text="large"` und `data-filter` nur, wenn gesetzt. CSS liest nur noch die
  Attribute; die früheren `@media (prefers-reduced-motion)`- und
  `@media (prefers-reduced-transparency)`-Blöcke sind zu `:where([data-motion="reduce"])`
  usw. geworden. `:where()` lässt die Spezifität jeder Regel, wie sie in der Media Query
  war. Skripte fragen `reducedMotion()` (`src/lib/a11y/settings.ts`) statt `matchMedia`,
  im Moment der Bewegung, damit eine Änderung sofort greift.
- **Systemwerte vor dem ersten Paint.** Ein kleines Skript im `<head>` setzt die drei
  Attribute aus den Media Queries, wie das Tageszeit-Skript (`a11yBootScript`, eine
  serialisierte Funktion, eine Implementierung). Danach folgt `A11ySync` Änderungen des
  Systems, aber nur für Einstellungen, die der Besucher nicht selbst gesetzt hat.
- **Nur für diesen Besuch, nichts gespeichert.** Die Wahl lebt in den Attributen und im
  Modulspeicher. Clientseitige Navigation behält sie (das Root-Layout bleibt), ein Neuladen
  oder "Benutzer wechseln" (lädt die Seite neu) beginnt wieder beim System. Verworfen:
  `sessionStorage`, um auch das Neuladen zu überstehen. Das wäre die erste lokale
  Speicherung der Seite; die Datenschutzerklärung sagt heute, dass nichts gespeichert wird,
  und die Systemeinstellung deckt den dauerhaften Fall ohnehin ab.
- **Kontrast erhöhen** dunkelt `--ink` und `--ink-2` nach (nachts heller), macht Linien und
  Glaskanten sichtbar und das Glas deckend wie "Transparenz reduzieren". Pro Tageszeit,
  weil die Nacht hell und dunkel tauscht.
- **Größere Schrift** setzt die Wurzelschrift auf 112,5 %. Schrift ist durchgehend in `rem`,
  Abstände in `px`: Der Text wächst, das Layout behält seine Maße.
- **Farbfilter korrigieren, sie simulieren nicht**, wie die Farbfilter von macOS und iOS:
  Daltonisierung, als eine 3x3-Matrix in linearem RGB, `M = I + E (I - S)`, mit S nach
  Machado, Oliveira und Fernandes (2009, Schweregrad 1) und der Fehlerverschiebung E nach
  Fidaner et al. (`src/lib/a11y/color-filters.ts`). Die Matrizen werden beim Build
  berechnet und als SVG-`<feColorMatrix>` gerendert (`A11yFilters`). Der Filter sitzt auf
  `<html>`: Auf dem Wurzelelement erzeugt `filter` keinen Containing Block, Menüleiste,
  Dock, Pille und Sheets bleiben fixiert. Graustufen ist `grayscale(1)`.
- **Ein Programmfenster**, kein Untermenü: `openApp("bedienung")`, ein `FloatingWindow`
  wie "Über dieses System". Am Desktop nicht modal, damit man die Wirkung sieht, während es
  offen ist; mobil ein Sheet aus der Fußzeile von "Wohin?" (neben Impressum und
  Datenschutz, die Suche findet es als Programm) mit History-Layer (ADR 0005,
  "Abweichungen"). Schalter sind native Checkboxen mit `role="switch"`, die Farbfilter eine
  native Radiogruppe.

## Verworfene Wege

- **Media Query und Attribut nebeneinander** (`@media (...) { :root:not([data-motion=full])
... }` plus `[data-motion=reduce] ...`). Hätte jede Regel doppelt gebraucht, nur damit
  sie ohne JavaScript greift; ohne JavaScript läuft das OS ohnehin nicht.
- **Simulationsfilter** (zeigen, wie eine Farbsehschwäche die Seite sieht). Für Menschen
  mit der Schwäche nutzlos; das System bietet Korrekturfilter, also die Seite auch.
- **Filter auf `body` oder `#main`.** Erzeugt einen Containing Block: fixierte Elemente
  würden mitscrollen.
- **Prüfbericht** (axe-Ergebnis und Kontrastwerte aus dem letzten Build) aus der Idee.
  axe läuft nach dem Build gegen den Build, sein Ergebnis gibt es beim Bauen noch nicht;
  ehrlich ginge das nur mit einer zweiten Pipeline. Kontrastwerte aus den Tokens zu
  rechnen, wäre ungenau (Glas mit Alpha über Verläufen). Entfällt.

## Folgen

- Neue Bewegungs- oder Transparenz-Regeln schreiben `:where([data-motion="reduce"])` bzw.
  `:where([data-transparency="reduce"], [data-contrast="more"])`, keine Media Query, und
  Skripte fragen `reducedMotion()`.
- Der Filter auf `<html>` kostet bei jedem Neuzeichnen etwas, nur solange er an ist.

## Test

`tests/unit/a11y.test.ts` (Matrizen: Grau bleibt grau, verwechselte Farben rücken
auseinander; Startwerte, Überstimmen, System folgen, Zurücksetzen),
`tests/e2e/bedienungshilfen.spec.ts` (Desktop und mobil: Öffnen, Tastatur, Fokus,
Systemwerte vor React, jeder Schalter in beide Richtungen, Filter mit fixierter
Menüleiste, nichts gespeichert, Zurück, axe Tag und Nacht, Kontrast und große Schrift AA
in allen vier Tageszeiten).
