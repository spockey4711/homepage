# Qualitätskriterien

Maßstab für jede Änderung an der Seite, unabhängig von Wettbewerben. Die Gliederung folgt
dem Awwwards-Raster (Design, Usability, Creativity, Content, Developer), die Kriterien sind
aber so formuliert, dass man sie mit Ja oder Nein beantworten kann. Was hier steht, gilt
für jede Richtung der Seite: Die Grundsatzfrage Desktop-Metapher oder One-Pager (HOME-75)
ist offen, und kein Kriterium setzt eine der beiden voraus.

Die Datei geht über das Awwwards-Raster hinaus: Der Abschnitt "Betrieb" deckt ab, was
eine Jury nicht sieht, Besucher aber merken (Verfügbarkeit, Datenschutz, Sicherheit).

Einzelbefunde (konkrete Fehler, Ideen) stehen als Work Items in Plane, nicht hier. Regeln,
die schon an anderer Stelle festgelegt sind, werden nur verlinkt: `AGENTS.md`, die ADRs in
`docs/adr/` und `docs/MOBIL-FEINPLANUNG.md`.

## So wird geprüft

- Jedes Kriterium hat eine Kennung (D1, U1, ...), damit Plane-Items und PRs darauf
  verweisen können.
- **Automatisch:** Ein Test in `tests/unit` oder `tests/e2e` prüft das Kriterium ganz oder
  teilweise; CI lässt ihn laufen (siehe "CI in zwei Stufen"), lokal `pnpm check`.
  Teilweise geprüfte Kriterien sagen, was fehlt.
- **Noch nicht automatisch:** Bis es einen Test gibt, wird das Kriterium vor dem PR von Hand
  geprüft, auf allen Referenz-Viewports und in allen vier Tagesphasen (`?zeit=`), wo es
  sichtbar ist. Wer einen Test dafür schreibt, trägt ihn hier ein.
- Eine Änderung, die ein Kriterium verletzt, ist nicht fertig. Eine bewusste Ausnahme
  steht mit Begründung im PR und als Plane-Item.

## CI in zwei Stufen

`.github/workflows/ci.yml` prüft in zwei Stufen, umgeschaltet über `E2E_TIER`
(`tests/support/tier.ts`, gelesen von `playwright.config.ts` und `tests/support/phases.ts`):

| Stufe  | Wann                                                     | E2E                                                                                                                                | Dazu                                                       |
| ------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `pr`   | jeder Pull Request                                       | jede Spec einmal auf `desktop` und `mobile` (Chromium), Phasen-Schleifen nur in `day`                                              | Lint, Typen, Unit, Lighthouse, Image                       |
| `full` | Push auf `main`, nachts (03:41 UTC), `workflow_dispatch` | alle Playwright-Projekte (alle Viewports, `mobile-webkit`, Firefox und WebKit am Desktop im eigenen Job) in allen vier Tagesphasen | wie `pr`, dazu `pnpm test:deploy` und `pnpm test:training` |

- Shards (Job "E2E plan" in `ci.yml`): 8 im PR-Lauf, 12 in der vollen Stufe. Gemessen am
  01.12.2026 (Wandzeit des ganzen Laufs): PR vorher rund 10 min mit 4 Shards, jetzt rund
  4 min; volle Stufe mit 8 Shards gut 8 min (ein Shard mit fast allen Axe-Seiten, einer
  mit `mobile-webkit` auf einem Worker), mit 12 Shards 5,7 min, dann begrenzt von den
  Deploy-Tests (5,5 min) und dem `mobile-webkit`-Shard.
- Tests, die über Tagesphasen laufen, nehmen `PHASES` aus `tests/support/phases.ts`, nie
  eine eigene Liste; dann schrumpfen sie im PR-Lauf von selbst. Ohne `E2E_TIER` läuft
  lokal die volle Matrix.
- Ein roter Lauf der vollen Stufe auf `main` öffnet das Issue mit dem Label `ci-main` oder
  kommentiert es (`scripts/ci-report.sh`), der nächste grüne schließt es. Die Beta bekommt
  nur grüne Push- und `workflow_dispatch`-Läufe; der nächtliche Lauf deployt nichts.

### Visueller Regressionstest

`tests/e2e/visuell.spec.ts` (HOME-85, D5, D6, D1) vergleicht die Startseite auf jedem
Referenz-Viewport mit Screenshots: den ersten Bildschirm in jeder Tagesphase, die ganze
Seite bei Tag. Fester Tag (21.06.2026) und feste Uhrzeit je Phase, Demo-Trainingsdaten,
Animationen aus, Körnung ausgeblendet (`tests/support/screenshot.css`), Toleranz 0,1 %
der Pixel. Im PR-Lauf `desktop` und `mobile` bei Tag, in der vollen Stufe alle fünf
Referenz-Viewports in allen Phasen.

Die Vorlagen in `tests/e2e/visuell.spec.ts-snapshots/` sind Linux-Screenshots aus dem
Playwright-Container der CI; auf dem Mac rendern Schriften anders, dort überspringt
sich die Spec. Nach einer gewollten Änderung:

1. Die betroffenen Vorlagen löschen und pushen. Für Viewports außerhalb des PR-Kerns
   zusätzlich die volle Stufe auf dem Branch starten:
   `gh workflow run ci.yml --ref <branch>`.
2. Der Lauf schreibt fehlende Vorlagen neu, wird rot und lädt sie als Artefakt
   `screenshots-<shard>` hoch.
3. `gh run download <run-id> -p 'screenshots-*' -D "$TMPDIR/shots"`, die PNGs nach
   `tests/e2e/visuell.spec.ts-snapshots/` kopieren, ansehen, committen.

Ein roter Vergleich legt Ist-, Soll- und Differenzbild in `playwright-traces-<shard>` ab.

## Referenz-Viewports

Auf diesen Größen muss die Seite pixelgenau stimmen. Die Shell-Grenze (ab 1024 x 600
Desktop) legt ADR 0005 fest.

| Viewport    | Shell   | Steht für               | Playwright-Projekt                                   |
| ----------- | ------- | ----------------------- | ---------------------------------------------------- |
| 390 x 844   | Mobil   | aktuelles Telefon       | `mobile` (dazu `mobile-webkit`)                      |
| 1280 x 720  | Desktop | kleiner Laptop          | `laptop-small` (nur @layout/@mobile, mit PR #42)     |
| 1366 x 630  | Desktop | flacher Laptop, Browser | `laptop-short` (nur @layout/@mobile)                 |
| 1440 x 900  | Desktop | Standard-Laptop         | `desktop` (dazu `desktop-firefox`, `desktop-webkit`) |
| 1920 x 1080 | Desktop | externer Monitor        | `monitor-fhd` (nur @layout/@mobile, mit PR #42)      |

Die Grenzfälle `mobile-small` (360 x 640), `phone-landscape`, `tablet-portrait` und
`tablet-landscape` laufen zusätzlich in Playwright mit; dort gilt "nichts kaputt", nicht
"pixelgenau".

## Design

- **D1 Typografie.** Nur die festgelegten Schriften und Schnitte (Bricolage Grotesque,
  Instrument Sans, `ui-monospace` für Code, siehe ADR 0009), Schriftgrößen in `rem`,
  Fließtext mit höchstens rund 75 Zeichen pro Zeile, keine Witwen in Überschriften
  (`text-wrap: balance` bzw. `pretty`). Kein Text wird abgeschnitten oder läuft aus seinem
  Container.
  Automatisch: teilweise. `tests/e2e/loading.spec.ts` prüft Schriftkerne und dass die
  Ersatzschriften den Hero nicht verschieben, `tests/e2e/contact.spec.ts` die
  Kontaktzeilen, `tests/e2e/reflow.spec.ts` abgeschnittenen Text auf jeder Seite bei
  200 % Zoom und 320 px. Auf den Referenz-Viewports im Allgemeinen: noch nicht automatisch.
- **D2 Raster und Abstände.** Abstände kommen aus den Custom Properties in `src/styles/`,
  nicht aus Einzelwerten. Gleichrangige Elemente haben gleiche Abstände. Kein Bereich ist
  eine leere Fläche ohne erkennbaren Zweck (kein Loch, das beim Scrollen oder nach dem
  Einklappen eines Elements bleibt).
  Noch nicht automatisch.
- **D3 Keine zufälligen Kollisionen.** Zwei Elemente überlappen entweder deutlich und
  gewollt (z. B. ein Fenster über einem anderen, die Katze auf einem Fenster) oder haben
  einen klaren Abstand von mindestens 8 px. Kein Rand berührt einen anderen, nichts ragt
  ein paar Pixel über den Viewport, ins Dock oder in die Menüleiste.
  Automatisch: teilweise. `tests/e2e/mobile-hero.spec.ts` (Hero ohne Überlappung),
  `tests/e2e/os.spec.ts` (Dock über allen Fenstern), `tests/e2e/layout.spec.ts` (kein
  horizontaler Scroll), Block "start screen" in `tests/e2e/layout.spec.ts` (mit PR #42:
  Desktop-Icons nicht unter dem Dock, das Dock verdeckt im ersten Viewport keinen Text).
  Die Desktop-Anordnung in `tests/e2e/kollision.spec.ts` (HOME-86, alle Desktop-Viewports):
  je zwei Fenster oder Icons gewollt und deutlich überlappend (Liste dort) oder mindestens
  8 px auseinander, nichts über den Seitenrand, der erste Bildschirm frei von Menüleiste
  und Dock; bekannte Befunde dort mit Plane-Item. Die übrigen Bereiche (Mobil, geöffnete
  Programme): noch nicht automatisch.
- **D4 Konsistente Icons und Badges.** Alle Icons stammen aus einem System: gleiche
  Strichstärke oder gleicher Clay-Stil, gleiches Raster, gleiche optische Größe auf
  derselben Ebene. Badges (Zähler, Tags, Chips) haben je Typ eine Form, eine Größe und
  eine Position.
  Regeln der Familie: `docs/ICONS.md`.
  Automatisch: teilweise. `tests/unit/glyphs.test.ts`: Jedes Zeichen folgt dem Raster und
  der einen Strichstärke, die Seite rendert genau die Quellen, und jeder tiefe Ton hat
  4,5:1 auf seiner Tonfarbe. Block "finder table" in `tests/e2e/layout.spec.ts`: In der
  Dateien-Tabelle steht jeder Chip einer Art in jeder Zeile an derselben Stelle. Optische
  Größe auf einer Ebene und Lage der Badges: noch nicht automatisch.
- **D5 Pixel-Perfektion.** Auf jedem Referenz-Viewport und in jeder Tagesphase: keine
  halben Pixel an Kanten, keine verschwommenen Rastergrafiken, keine abgeschnittenen
  Elemente, Tabellenspalten bündig, Bilder im richtigen Seitenverhältnis.
  Automatisch: teilweise. Block "start screen" in `tests/e2e/layout.spec.ts` (mit PR #42):
  Desktop-Icons vollständig im Viewport und nicht unter dem Dock. Block "finder table"
  ebenda: jede Spalte der Dateien-Tabelle bündig mit ihrem Kopf (1 px). Dazu der visuelle
  Regressionstest der Startseite (siehe "Visueller Regressionstest"); er fängt
  Veränderungen gegenüber der Vorlage, nicht Fehler, die schon in der Vorlage stehen.
  Andere Seiten und geöffnete Fenster: noch nicht automatisch.
- **D6 Tagesphasen.** Jede Tagesphase ist ein fertiges Design, keine Variante zweiter
  Klasse: Kontrast (siehe X3), Glas, Schatten und Bilder stimmen in allen vier.
  Automatisch: teilweise. Kontrast über `tests/e2e/tageszeit.spec.ts` und
  `tests/e2e/mobile-glass.spec.ts`, Schatten über `tests/e2e/schatten.spec.ts`. Die
  Optik der Startseite je Phase hält der visuelle Regressionstest fest (siehe "Visueller
  Regressionstest"); ob die Vorlage selbst stimmt, bleibt Handarbeit.

## Usability

- **U1 Navigation.** Jeder Bereich ist von überall in höchstens zwei Schritten erreichbar,
  und man sieht jederzeit, wo man ist. Ein Bedienelement, das ein Verhalten verspricht
  (Dock, Icon, Fensterknopf, Menüeintrag), hält es: jeder Klick hat eine sichtbare
  Wirkung.
  Automatisch: teilweise. `tests/e2e/os.spec.ts` (Dock, Systemmenü),
  `tests/e2e/mobile-nav.spec.ts` (Pille, "Wohin?"). "Jeder Klick hat sichtbare Wirkung"
  in `tests/e2e/klickwirkung.spec.ts`: Dock (erster und zweiter Klick), Systemmenü,
  Menüleiste, Desktop-Icons, Einklappen jedes Fensters, jeder Eintrag in "Wohin?", jeder
  Klick beim Durchschalten von Home und Arbeit. Das vordere Fenster hat eine kräftigere
  Titelleiste als die übrigen (HOME-155, `tests/e2e/os.spec.ts`). Ein weiterer Dock-Klick
  auf ein Fenster, das schon vorn ist, lässt seinen Rahmen aufleuchten (HOME-134), bei
  reduzierter Bewegung 400 ms ohne Animation. "Fenster anordnen" ist ausgegraut
  (`aria-disabled`), solange kein Fenster verschoben oder eingeklappt ist (HOME-135).
- **U2 Klickziele.** Mindestens 24 x 24 CSS-Pixel (WCAG 2.2 AA, 2.5.8), auf Touch-Geräten
  mindestens 44 x 44. Was wie ein Link oder Knopf aussieht, ist einer, und was klickbar
  ist, sieht so aus (z. B. Projekt-Screenshots).
  Automatisch: teilweise. Die axe-Regel `target-size` (24 x 24) läuft in jedem axe-Scan
  (`tests/support/axe.ts`, siehe X3). 44 x 44 auf Touch prüft
  `tests/e2e/mobile-targets.spec.ts` per Treffertest auf den mobilen Projekten; bekannte
  Ausnahmen stehen dort mit Plane-Item. "Sieht klickbar aus": noch nicht automatisch.
- **U3 Keine Sackgassen.** Jede Seite und jedes Fenster hat am Ende einen Weg weiter
  (nächster Inhalt, Übersicht, Start). Zurück (Browser, System, Escape) führt dorthin,
  woher man kam.
  Automatisch: teilweise. History-Layer und Zurück in `tests/e2e/mobile-nav.spec.ts`,
  `tests/e2e/mobile-sheets.spec.ts`, `tests/e2e/mobile-case.spec.ts`,
  `tests/e2e/os.spec.ts`; die 404-Seite in `tests/e2e/not-found.spec.ts`. "Ein Weg weiter
  am Ende" der Seiten (ohne die Demo) in `tests/e2e/deep-links.spec.ts`, dort auch
  "Nächstes Projekt" am Ende einer Case Study, als Seite und als Fenster über dem
  Desktop (HOME-56). Die Programm-Fenster am Desktop (Papierkorb, Zeitmaschine, Über
  dieses System, Systembericht, Benutzer, Bedienungshilfen, Werkbank, Tageszeit, Demo) in
  `tests/e2e/programme.spec.ts` (HOME-139).
- **U4 Keine leeren Ziele.** Nichts Verlinktes ist leer oder Platzhalter: Ein Bereich ohne
  Inhalt (z. B. ein Blog ohne Einträge, eine Zeitmaschinen-Version ohne Bild) wird nicht
  verlinkt, bis er Inhalt hat. Keine `[...]`-Platzhalter auf öffentlich verlinkten Seiten.
  Automatisch: `tests/e2e/links.spec.ts` durchsucht jede von `/` verlinkte Seite (Desktop
  und mobil) nach Platzhaltern und leeren Listen (`data-empty`). Bekannte Befunde stehen
  dort mit ihrem Plane-Item, werden bei jedem Lauf gemeldet und haben je ein
  `test.fixme`; ein neuer Befund lässt den Test fehlschlagen. Fenster, die erst ein Klick
  öffnet (Programme), samt ihren Frames in `tests/e2e/programme.spec.ts` (HOME-139).
- **U5 Tastatur.** Alles ist mit der Tastatur erreichbar und bedienbar, in sinnvoller
  Reihenfolge, mit sichtbarem Fokus; Menüs und Popover folgen dem passenden ARIA-Muster
  (Pfeiltasten, Escape, Fokus zurück auf den Auslöser). Nichts braucht Ziehen.
  Automatisch: teilweise, je Funktion (z. B. `tests/e2e/tageszeit.spec.ts`,
  `tests/e2e/bedienungshilfen.spec.ts`, `tests/e2e/mobile-nav.spec.ts`,
  `tests/e2e/werkbank.spec.ts`). Vollständiger Tab-Durchlauf der Startseite auf Desktop
  und Mobil in `tests/e2e/tab-durchlauf.spec.ts`: jedes Element erreicht, Reihenfolge,
  sichtbarer Fokus, im Bild und nicht unter Menüleiste, Dock oder Pille, keine
  Fokusfalle, Shift+Tab zurück. Menüs und Popover: je Funktion.
- **U6 Mobil.** Mobil gelten die Regeln aus ADR 0005 und `docs/MOBIL-FEINPLANUNG.md`:
  Navigation im Daumenbereich, Zurück ohne Gesten, kein horizontaler Scroll, kein Zoom
  beim Fokus auf Eingabefelder, höchstens drei geblurrte Elemente im Bild.
  Automatisch: `tests/e2e/layout.spec.ts`, `tests/e2e/mobile-*.spec.ts`,
  `tests/e2e/boot.spec.ts`, auf `mobile`, `mobile-webkit` und den Grenzfall-Projekten.
- **U7 Teilen und Wiederkehren.** Jede Case Study, jeder Blogtext und jeder Bereich der
  Startseite hat eine Adresse, die direkt aufgerufen dasselbe zeigt wie nach dem Klick
  dorthin (Bereiche per Anker, Rollen per `?als=`). Wer über einen geteilten Link kommt,
  hat keinen Verlauf auf der Seite: Das Schließen oder "Übersicht" führt dann zum Start der
  Seite, nie aus ihr hinaus und nie ins Leere. Für Zurück innerhalb der Seite gilt U3.
  Automatisch: teilweise. Direktaufruf der Case Study in `tests/e2e/os.spec.ts` und
  `tests/e2e/mobile-case.spec.ts` (mobil mit "Übersicht"), Blog in
  `tests/e2e/blog.spec.ts`, Rollen in `tests/e2e/benutzer.spec.ts`. Direktaufruf mit
  Bereichsanker (`/#arbeit`, `/projekte/<slug>#learnings`; Abschnitte von Case Studies und
  Blogtexten haben eine id aus ihrer Überschrift) und Schließen nach Direktaufruf in
  `tests/e2e/deep-links.spec.ts`.

## Creativity

- **C1 Signature-Moment in den ersten Sekunden.** Was die Seite von anderen
  Portfolio-Seiten unterscheidet, ist innerhalb von drei Sekunden nach dem ersten Paint
  ohne Klick und ohne Scrollen sichtbar, auf Desktop und Mobil. Heute sind das Kölns
  Tagesphasen und das Training als Systemmonitor; ein Feature, das nur per Klick oder
  Menü auffindbar ist, zählt nicht.
  Noch nicht automatisch.
- **C2 Ein Konzept, konsequent.** Die gewählte Leitidee bestimmt Layout, Navigation und
  Microcopy überall gleich. Kein Bereich wirkt wie ein Fremdkörper (z. B. ein Standard-
  Footer oder eine Landingpage-Sektion innerhalb einer anderen Metapher, oder umgekehrt).
  Noch nicht automatisch.
- **C3 Bewegung mit Absicht.** Jede Animation erklärt etwas (Herkunft, Zustand, Wechsel)
  und ist kürzer als 1 s; Ladescreens dauern höchstens 1 s und überdecken nie das
  LCP-Element (ADR 0005).
  Automatisch: teilweise, für den Ladescreen in `tests/e2e/boot.spec.ts`.

## Content

- **K1 Case Studies mit Visuals.** Jede Case Study hat mindestens drei Visuals
  (Screenshot, Diagramm, Video), eines davon vor dem ersten Textabschnitt. Kein Abschnitt
  des Gerüsts (ADR 0003) ist länger als etwa eine Bildschirmhöhe ohne Visual,
  Zwischenüberschrift oder Kennzahl. Fenster und eigene Seite zeigen denselben Inhalt
  (ADR 0001).
  Automatisch: teilweise. Gerüst und Kennzahlen in `tests/unit/content.test.ts`, Fenster
  und Seite gleich (Leiste, Titel, Gliederung, Dokumenttitel) in
  `tests/e2e/case-study.spec.ts`. Anzahl und Lage der Visuals in
  `tests/e2e/inhalt.spec.ts` (HOME-94): ein Visual vor dem ersten Abschnitt, mindestens
  drei insgesamt; Case Studies mit zu wenigen stehen dort als bekannter Befund (HOME-55).
- **K2 Sprache.** Jede Seite hat genau eine Sprache, und `lang` stimmt mit ihr überein.
  Gibt es eine zweite Sprache, ist sie vollständig (keine halb übersetzte Seite). Sichtbare
  Texte schreibt Yannik (`AGENTS.md`), ohne Halbgeviert- und Geviertstriche und ohne Emoji.
  Automatisch: teilweise. Striche, Emoji, NDA-Projekt in `tests/unit/content.test.ts`;
  `lang="de"` auf jeder Seite und den statischen Builds, gültige `lang` an fremdsprachigen
  Teilen und gleiche Übersetzungen (`hreflang`) auf jeder Seite in
  `tests/e2e/inhalt.spec.ts` (HOME-94). Ob der Text wirklich in der Sprache von `lang`
  steht: noch nicht automatisch.
- **K3 Fakten stimmen.** Projekte, Daten und Links kommen aus `src/content/*.ts` und
  folgen den Projektregeln in `AGENTS.md`; externe Links nur über https.
  Automatisch: `tests/unit/content.test.ts`, `tests/unit/seo.test.ts`.
- **K4 Botschaft in fünf Sekunden.** Ohne Klick und ohne Scrollen ist nach fünf Sekunden
  klar, wer Yannik ist, was er macht und wie man ihn erreicht, auf jedem
  Referenz-Viewport. Kontakt und Lebenslauf (PDF) sind von der Startseite mit einem Klick
  erreichbar.
  Automatisch: teilweise. Name und Positionierungszeile in `tests/e2e/seo.spec.ts` und
  mobil ohne Scrollen in `tests/e2e/mobile-hero.spec.ts`, Lebenslauf mit einem Klick in
  `tests/e2e/lebenslauf.spec.ts`, Name, Positionierungszeile und Kontakt-Link am Desktop
  vollständig und unverdeckt im ersten Viewport aller Desktop-Referenz-Viewports in
  `tests/e2e/botschaft.spec.ts`. Ob die Botschaft in fünf Sekunden ankommt: von Hand.
- **K5 Aktuell.** Alles Sichtbare stimmt am Tag des Besuchs: "baut gerade"
  (`src/content/werkbank.ts`), Daten und Zeiträume, Lebenslauf-PDFs in
  `public/lebenslauf/`, Projektliste, Zeitmaschine "heute". Regel: Am ersten Werktag jedes
  Monats geht Yannik diese Liste durch; was älter als 90 Tage ungeprüft ist, gilt als
  Befund. Training kommt live aus Strava (B2).
  Jede zeitgebundene Angabe ("seit", "baut gerade", aktueller Job und Studienstand,
  Zählungen wie "18 Stack-Varianten", Projektjahre, Rechtstexte, Lebenslauf-PDFs) trägt
  ein unsichtbares Prüfdatum `checked: "JJJJ-MM-TT"`: in `src/content/*.ts` direkt neben
  der Angabe, für Aussagen in Yanniks Texten (`content/*.mdx`) in
  `src/content/aktualitaet.ts`, dort mit dem wörtlichen Zitat, damit eine Textänderung
  auffällt. Was sich aus einem Datum ergibt, wird ausgerechnet statt abgeschrieben
  (Chips und Lebenslauf aus `job.since` und `university`).
  Schwelle: 90 Tage (`MAX_UNCHECKED_DAYS` in `src/lib/content/freshness.ts`). Ist ein
  Prüfdatum älter, ist die Angabe fällig; das ist ein Befund, kein Flake. Dann die Angabe
  prüfen, falsche Angaben korrigieren (Texte schreibt Yannik) und das Prüfdatum auf den
  Tag der Prüfung setzen. Ein Prüfdatum nur nach echter Prüfung hochsetzen.
  Automatisch: teilweise, in zwei Teilen; ob eine Angabe inhaltlich stimmt, prüft weiter
  ein Mensch. Die Liste aller Prüfdaten steht in `tests/aktualitaet/checks.ts`.
  - Konsistenz, im Gate bei jedem Push (`tests/unit/aktualitaet.test.ts`): jede Angabe hat
    ein Prüfdatum, keins liegt in der Zukunft; zitierte Aussagen stehen noch im Text;
    ausgerechnete Angaben passen zu heute (kein "seit" in der Zukunft, voraussichtliches
    Studienende nicht vorbei, kein Projektjahr und kein Case-Study-Zeitraum in der Zukunft,
    "seit" der IW-Case-Study gleich dem Lebenslauf, "bestellt ist es noch nicht" passt zur
    Werkbank, "über 200 Browser-Tests" stimmt).
  - Fälligkeit, wöchentlich und nie im Gate, damit ein fälliges Datum keinen PR blockiert:
    `tests/aktualitaet/faellig.test.ts` (lokal `pnpm test:aktualitaet`). Der Uptime-Workflow
    (`.github/workflows/uptime.yml`, montags 06:41 UTC, `scripts/uptime.sh aktualitaet`)
    öffnet ein Issue mit Label `aktualitaet` und der Liste der fälligen Angaben oder
    kommentiert das offene mit der aktuellen Liste; ist nichts mehr fällig, schließt er es.
- **K6 Einheitliche Begriffe.** Ein Ding hat überall denselben Namen: in Menüleiste, Dock,
  "Wohin?", Fenstertiteln, Überschriften, Suche und Meta-Daten (Beispiel: nicht hier
  "Finder" und dort "Dateien" für dasselbe). Die Wörter wählt Yannik; das Kriterium prüft
  nur, dass sie einheitlich sind.
  Noch nicht automatisch.

## Developer

- **X1 Semantik und SEO.** Echte Landmarks, genau eine `h1` pro Seite, Überschriften ohne
  Sprung, Bilder mit sinnvollem `alt`. Jede öffentliche Seite hat Titel, Beschreibung,
  Canonical und Open Graph, steht in der Sitemap und liefert JSON-LD, wo passend.
  Automatisch: `tests/unit/seo.test.ts`, `tests/e2e/seo.spec.ts`; Landmarks und
  Überschriften teilweise über axe (siehe X3).
- **X2 Animationen und reduzierte Bewegung.** Jede Animation läuft nur auf `transform`,
  `opacity`, `clip-path` oder CSS-Variablen per Ref (siehe `AGENTS.md`), ohne Layout pro
  Frame. Mit reduzierter Bewegung (System oder Bedienungshilfen, ADR 0008) gibt es keine
  Bewegung über Ein- und Ausblenden hinaus, und der Inhalt ist sofort da.
  Automatisch: teilweise. `tests/e2e/bedienungshilfen.spec.ts`, `tests/e2e/shade.spec.ts`,
  `tests/e2e/mobile-glass.spec.ts`, `tests/e2e/boot.spec.ts`,
  `tests/e2e/not-found.spec.ts`, `tests/e2e/os.spec.ts`. Für neue Animationen gibt es
  keinen allgemeinen Test: jede bringt ihren eigenen mit.
- **X3 Accessibility AA in jeder Tagesphase.** WCAG 2.2 AA auf jeder Seite und in jedem
  Fenster, in allen vier Tagesphasen, auch mit "Kontrast erhöhen" und "Größere Schrift".
  axe meldet nichts.
  Automatisch: teilweise. Ganze Startseite in allen Phasen am Desktop
  (`tests/e2e/tageszeit.spec.ts`) und mobil (`tests/e2e/mobile-glass.spec.ts`), dazu
  jede weitere Seite (Case Studies, Impressum, Datenschutz, Blog, Hallo, Zeitmaschine,
  Demos, Rollen, 404) und jede Case Study als Fenster in allen Phasen auf Desktop und
  Mobil (`tests/e2e/seiten-axe.spec.ts`), außerdem einzelne Fenster in
  `tests/e2e/bedienungshilfen.spec.ts`, `benutzer.spec.ts`, `belegung.spec.ts`,
  `blog.spec.ts`, `hallo.spec.ts`, `systembericht.spec.ts`, `werkbank.spec.ts`,
  `schatten.spec.ts`, `not-found.spec.ts`. Alle Scans laufen über `tests/support/axe.ts`.
  Kontrast auf der Tapete sieht axe nicht zuverlässig (Kommentar in `tageszeit.spec.ts`),
  dort helfen nur Pixelmessungen. "Kontrast erhöhen" und "Größere Schrift" auf allen
  Seiten: noch nicht automatisch.
- **X4 Performance.** Die Budgets unten gelten. Keine Konsolenfehler, keine Warnungen
  über ungenutzte Preloads, keine 4xx- oder 5xx-Antwort beim Laden einer verlinkten Seite.
  Automatisch: teilweise. Konsolenfehler und -warnungen auf `/` (Desktop und mobil, bis
  3,5 s nach dem Load-Event, also auch ungenutzte Preloads) in `tests/e2e/os.spec.ts`,
  Schriftkerne und Lazy Loading in `tests/e2e/loading.spec.ts`, Blur-Budget in
  `tests/e2e/mobile-glass.spec.ts`, die Budgets wie unter "Performance-Budgets"
  beschrieben. Status 200 jeder von `/` verlinkten Seite und Datei, eine h1 oben und
  keine leeren Links in `tests/e2e/links.spec.ts`. Konsolenfehler auf anderen Seiten als
  `/`: noch nicht automatisch.
- **X5 Responsive.** Auf allen Referenz-Viewports und Grenzfällen genau eine Shell, kein
  horizontaler Scroll, nichts außerhalb des Viewports, was dorthin gehört.
  Automatisch: `tests/e2e/layout.spec.ts`, `tests/unit/shell-media.test.ts`.
- **X6 Meta.** Favicon (SVG und PNG-Fallback), Apple-Touch-Icon, Web-App-Manifest,
  `theme-color` passend zur Tagesphase oder zur Grundfarbe, OG- und Twitter-Bild als PNG
  in 1200 x 630.
  Automatisch: teilweise. OG- und Twitter-Bild in `tests/e2e/seo.spec.ts`. Favicon,
  Manifest, `theme-color`: noch nicht automatisch.
- **X7 Accessibility über AA hinaus.** Bei 200 % Zoom bleibt alles nutzbar, und bei 320
  CSS-Pixel Breite (1280 x 1024 mit 400 % Zoom) fließt der Inhalt ohne horizontales
  Scrollen um (WCAG 1.4.10). Im Windows-Kontrastmodus (`forced-colors: active`) sind alle
  Bedienelemente, Fokusringe und Zustände sichtbar. Vor größeren Änderungen (neuer
  Bereich, neue Navigation, neues Fenster) gibt es einen Durchlauf von Hand mit VoiceOver
  auf macOS und iOS; das Ergebnis steht im PR.
  Automatisch: teilweise. `tests/e2e/reflow.spec.ts` prüft jede Seite und die 404-Seite
  bei 200 % Zoom (1280 x 720, also 640 x 360 CSS-Pixel) und bei 320 x 256 (1280 x 1024 mit
  400 %): kein horizontaler Scroll, kein Kasten über den Viewport, kein Text aus seinem
  Kasten, jedes Bedienelement per Tab erreichbar und nicht ganz unter der Pille (WCAG
  2.4.11), jeder Eintrag in "Wohin?" erreichbar. Text bricht um statt abgeschnitten zu
  werden; einzige Ausnahme ist die Adresszeile der Zeitmaschine, die in der Mitte kürzt
  und die volle Adresse als Tooltip und für Screenreader trägt (ADR 0008, Nachtrag).
  Dazu: Fließtext trennt Silben, Überschriften, Links und Beschriftungen nicht.
  `tests/e2e/forced-colors.spec.ts` prüft mit `forced-colors: active` am Desktop und mobil
  Fokusringe, Rahmen von Fenstern, Leisten, Knöpfen und Chips, die Glyphen der Icons,
  Lastbalken, Phasen- und Live-Punkte und Ordner-Icons in Systemfarben und am Desktop
  die Zustände von Dock, Finder, Schaltern und Radios. Geöffnete Fenster und
  Sheets außer "Wohin?" und den Bedienungshilfen: noch nicht automatisch. VoiceOver bleibt
  Handarbeit.
- **X8 Browser.** Die jeweils aktuellen Versionen von Chrome, Safari und Firefox auf
  Desktop und Mobil zeigen die Seite gleich und ohne Fehler. Untergrenze des Builds ist
  die Browserliste in `package.json` (Chrome und Edge 111, Firefox 113, Safari 16.4).
  Automatisch: teilweise. Playwright deckt Chromium (Desktop und Pixel 7 samt
  Grenzfällen), mobiles WebKit (`mobile-webkit`, iPhone 15, nur @layout/@mobile) und
  seit HOME-83 Firefox und Safari am Desktop ab (`desktop-firefox`, `desktop-webkit`,
  1440 x 900): die @layout-Tests und ein Rauchtest mit dem Tag @browsers (Startseite in
  jeder Tagesphase mit axe, Fenster öffnen und schließen, Dock, Case Study als Fenster
  und Seite, Tastatur in Menüleiste und Werkbank, Tapete beim geteilten ersten Laden,
  Deep-Links auf Abschnitte und der Link-Crawl, HOME-159).
  Der Rest der Suite läuft nur in Chromium; die axe-Scans der Fenster laufen auch in
  Firefox, seit `tests/support/axe.ts` den Absturz von Playwrights Firefox umgeht
  (HOME-158). Safari springt mit Tab nicht auf Links
  (Systemeinstellung); Tests, die Links per Tab erreichen, nehmen dort Option-Tab
  (`tests/support/keyboard.ts`).

## Betrieb

- **B1 Verfügbarkeit.** Die Seite antwortet nie mit 5xx. Ein fehlgeschlagenes Deploy
  rollt automatisch zurück (`deploy/deploy-remote.sh`), ein Ausfall fällt innerhalb von
  15 Minuten auf.
  Automatisch: Uptime-Monitor `.github/workflows/uptime.yml` (`scripts/uptime.sh`) fragt
  alle 15 Minuten `/` und `/api/health` ab und hält dann ein Issue mit Label "uptime"
  offen; `/api/health` in `tests/e2e/health.spec.ts` und `tests/unit/health.test.ts`.
  Gelegentliche einzelne 5xx zwischen zwei Abfragen sieht der Monitor nicht.
- **B2 Robust bei fehlenden Daten.** Fällt Strava aus, ist der Cache alt oder leer oder
  fehlen die Keys, sieht die Seite trotzdem fertig aus: keine leeren Kästen, keine
  Fehlermeldung, kein Layout Shift (ADR 0006). Ohne JavaScript ist aller Inhalt lesbar und
  jeder Bereich erreichbar (Server-Rendering); was ohne Skript nicht funktioniert, ist
  ausgeblendet oder ein Link, auch die Trainingskästen
  ([ADR 0010](adr/0010-ohne-javascript.md)).
  Automatisch: Rückfall auf Demo-Daten und unlesbarer Cache in
  `tests/unit/training-strava.test.ts`, alter Cache als "degraded" in
  `tests/unit/health.test.ts` (der Uptime-Monitor öffnet dann täglich ein Issue mit Label
  "strava"), Platzhalter während des Ladens in `tests/e2e/tageszeit.spec.ts`. Ohne
  JavaScript: `tests/e2e/mobile-nav.spec.ts`, `tests/e2e/mobile-files.spec.ts`,
  `tests/e2e/zeitmaschine.spec.ts`, `tests/e2e/boot.spec.ts`, für den Desktop
  `tests/e2e/desktop-no-js.spec.ts` (derselbe sichtbare Text wie mit Skript, nur
  Bedienelemente, die ohne Skript funktionieren, Navigation über Links), für beide Shells
  `tests/e2e/desktop-no-js.spec.ts` und `tests/e2e/mobile-no-js.spec.ts` (kein toter
  Knopf auf irgendeiner Seite, Trainingskästen nur mit Skript). Kein Layout
  Shift durch die Trainingsdaten: `tests/e2e/layout-shift.spec.ts` vergleicht die Boxen
  von Platzhalter, Demo-Daten und einem eigenen Strava-Cache (voll, alt, leer, wenig).
- **B3 Datenschutz und Recht.** Kein Tracking mit Cookies oder Gerätekennungen ohne
  Einwilligung; die Statistik (Umami, eigene Subdomain) kommt ohne Cookies aus. Keine
  Inhalte von Drittanbietern (Schriften, Skripte, Einbettungen) ohne Grund, der in der
  Datenschutzerklärung steht. Impressum und Datenschutz sind von jeder Seite und jedem
  Zustand aus mit einem Klick erreichbar. Strava-Daten verraten keinen genauen Ort, keine
  Route und keine genaue Uhrzeit (nur Tag und grobe Tageszeit).
  Automatisch: teilweise. Strava ohne Name, Puls, Startzeit und mit grobem Tag in
  `tests/unit/training-strava.test.ts`, Umami nur mit vollständiger Konfiguration in
  `tests/unit/analytics.test.tsx`, Cloudflare in der Datenschutzerklärung in
  `tests/unit/content.test.ts`, Erreichbarkeit der Seiten in `tests/e2e/os.spec.ts`.
  Keine Cookies, kein Web Storage außer den erklärten Schlüsseln von /2001, keine
  fremden Hosts (Ausnahme: Umami, wenn konfiguriert), keine Request-Schleifen und
  Impressum und Datenschutz mit einem Klick auf jeder Route und in jedem Fenster, Desktop
  und mobil, in `tests/e2e/privacy.spec.ts`. Wo der Fuß fehlt oder inert ist (modale
  Overlays mobil, Demo-Seite mobil, /hallo), verlinkt die Zeile `LegalLine` beide Seiten.
- **B4 Sicherheits-Header und https.** Jede Antwort trägt die vorgeschriebenen Header,
  und http leitet dauerhaft (301) auf https um. Das Soll steht in
  `deploy/security-headers.json` (mit PR #40); hier werden keine eigenen Sollwerte
  gepflegt. Die App setzt ihre Header in `next.config.ts`, HSTS setzt nginx.
  Automatisch (mit PR #40): `scripts/uptime.sh headers` prüft das Soll nach jedem Deploy
  (`.github/workflows/deploy.yml`) und täglich (`.github/workflows/uptime.yml`),
  `tests/unit/security-headers.test.ts` hält `next.config.ts` und die nginx-Vorlagen
  daran (`docs/DEPLOY.md`, Abschnitt 14).

| Header                    | Ist live 01.12.2026                        |
| ------------------------- | ------------------------------------------ |
| Strict-Transport-Security | fehlt (auch auf der Beta)                  |
| Content-Security-Policy   | `frame-ancestors 'self'`                   |
| X-Content-Type-Options    | `nosniff`                                  |
| Referrer-Policy           | `strict-origin-when-cross-origin`          |
| X-Frame-Options           | `SAMEORIGIN`                               |
| Permissions-Policy        | `camera=(), microphone=(), geolocation=()` |
| http auf https            | 301                                        |

Das Soll für jeden dieser Header steht nur in `deploy/security-headers.json`. Ziele über
das heutige Soll hinaus: HSTS bekommt `includeSubDomains` und `preload` erst, wenn alle
Subdomains https können. Eine vollständige CSP (`default-src`, `script-src`, ...) ist ein
Ziel (Plane HOME-79), kein heutiges Soll.

## Performance-Budgets

Ausgangswerte sind die Ist-Werte der Live-Seite vom 01.12.2026. Ein Budget darf nur
strenger werden, nie lockerer; wer es lockern will, begründet das in einem ADR. Die
Zahlen für die automatischen Prüfungen stehen in [`budgets.json`](../budgets.json).

| Messgröße                            | Budget           | Ist 01.12.2026 (vorher -> nachher HOME-69/80) | Automatisch               |
| ------------------------------------ | ---------------- | --------------------------------------------- | ------------------------- |
| LCP `/`, kalt, Slow 4G, CPU 4x       | höchstens 2,0 s  | Live 1,97 s; lokal 1,86 -> 1,86 s             | nein (Lighthouse-LCP: CI) |
| CLS `/`                              | höchstens 0,01   | 0,01; lokal 0,0006 -> 0                       | Lighthouse, Playwright    |
| JavaScript beim Laden von `/` (gzip) | höchstens 186 KB | 187,0 -> 185,3 KB                             | `pnpm check:budgets`      |
| Lighthouse Accessibility             | 100              | 100                                           | Lighthouse in CI          |
| Lighthouse SEO                       | 100              | 100                                           | Lighthouse in CI          |
| Lighthouse Best Practices            | 100              | 100                                           | Lighthouse in CI          |
| OG- und Twitter-Bild                 | höchstens 300 KB | 723 KB                                        | nein                      |
| INP (Klick, Tippen, Taste)           | höchstens 200 ms | 80 ms (erstmals gemessen, siehe unten)        | nein                      |
| TTFB `/`, Median aus 9 Anfragen      | höchstens 0,2 s  | 0,18 s                                        | nein                      |
| Webfonts beim Laden von `/`          | höchstens 128 KB | 140,3 -> 127,1 KB                             | `pnpm check:budgets`      |
| CSS beim Laden von `/` (gzip)        | höchstens 24 KB  | 33,8 -> 33,9 KB; 29,5 -> 21,7 KB (HOME-133)   | `pnpm check:budgets`      |
| Bilder beim Laden von `/`            | höchstens 45 KB  | Desktop 44 KB; mobil 3x 72,8 -> 64,0 KB       | nein                      |
| Einzelnes Bild (übertragen)          | höchstens 100 KB | 21 KB                                         | nein                      |
| Ziehen und Animationen               | 60 fps           | Ziehen 60 fps, kein Frame über 16,7 ms        | nein                      |

- **Messung von Hand:** Chrome DevTools bzw. Lighthouse gegen den Produktions-Build
  (`pnpm build`, dann `pnpm start`) oder die Beta, Cache deaktiviert, Netzwerk "Slow 4G",
  CPU 4x verlangsamt. LCP ist der Median aus drei Läufen. JavaScript, Webfonts, CSS und
  Bilder zählen, was bis zum Load-Event übertragen wird (Spalte "Transferred" im
  Netzwerk-Tab, also mit Antwort-Headern), auf 1440 x 900 und 390 x 844; es gilt der
  größere Wert. KB sind 1.000 Byte. Skripte anderer Herkunft (Statistik, Cloudflare)
  zählen nicht mit.
- **Automatisch, Bytes:** `pnpm check:budgets` (`scripts/check-budgets.mts`) liest nach
  `pnpm build` nur den Build: das vorgerenderte HTML von `/` und die Font-Preloads aus
  seinem `Link`-Header. JavaScript (alle `<script src>` außer `noModule`) und CSS zählen
  gzip-komprimiert wie von `next start` ausgeliefert, Fonts wie gespeichert, dazu je
  Datei 0,6 KB Header (`headerBytesPerFile`, was `next start` sendet). Das entspricht
  "Transferred" ohne Server und Browser, also ohne Rauschen. Teil von `pnpm check` und
  in CI im ersten E2E-Shard. Bilder fehlen bewusst: Was davon bis zum Load-Event lädt,
  hängt am Lazy Loading und damit am Timing.
- **Automatisch, Lighthouse:** Job "Lighthouse" in `.github/workflows/ci.yml`,
  `pnpm lighthouse` mit [`lighthouserc.mjs`](../lighthouserc.mjs): je drei Läufe mobil
  und Desktop gegen `next start`, gewertet wird der Median-Lauf. Accessibility, SEO und
  Best Practices müssen 100 sein, CLS höchstens 0,01. Lighthouse drosselt simuliert, sein
  LCP ist deshalb nicht die DevTools-Zahl aus der Tabelle (mobil rechnet es mit langsamerer
  CPU und Verbindung). `budgets.json` gibt dafür eigene Grenzen mit Spielraum für
  CI-Rauschen vor: mobil 3,9 s, Desktop 0,9 s. Lokal gemessen (Lighthouse 13.6, je drei
  Läufe): mobil 3,68 -> 3,62 s, Desktop 0,32 -> 0,32 s, beide Läufe ohne Streuung über
  30 ms. Lokal nur bei Bedarf: `CHROME_PATH=<Chromium> LH_PRESET=mobile pnpm lighthouse`.
- **Ist-Werte vom 01.12.2026, vorher -> nachher:** "vorher" ist `main` vor HOME-69/80,
  "nachher" der Stand danach, beide lokal mit `next start`, Playwright-Chromium und
  `pnpm check:budgets`. JavaScript lag mit 187,0 KB 1 KB über dem Budget; die erste
  Live-Messung (187 KB, ungedrosselt) war also kein Messfehler. Jetzt 185,3 KB, weil die
  Katze der 404-Seite nur noch auf einer 404 lädt (`LazyCatCorrection`, vorher steckte sie
  über die Fehlergrenze des Layouts im JavaScript jeder Seite). Webfonts: Bricolage
  Grotesque gibt die ASCII-Zeichen für Code (Raute, Dollar, Stern, Plus, Kleiner, Gleich,
  Größer, At, Backslash, Zirkumflex, Unterstrich, Gravis, geschweifte Klammern,
  senkrechter Strich) an ihre Restdatei ab, der Kern schrumpft von 94,2 auf 81,0 KB
  (`scripts/font-subsets.py`); kein Zeichen geht verloren, eine Überschrift mit einem
  davon lädt die Restdatei nach. Instrument Sans setzt auf `/` jedes ASCII-Zeichen und
  bleibt, wie sie ist. Das Budget ist auf 128 KB verschärft. CSS: +0,1 KB, weil die
  `@font-face` der Blog-Kursive jetzt im globalen Stylesheet steht (sonst ein eigener
  Chunk, den das Prefetching der Blog-Links ungenutzt vorlädt). TTFB und OG-Bild sind
  die Live-Werte, Bilder lokal nach dem Load-Event plus 4 s.
- **Ungenutzte Preloads (HOME-69):** Das erste Arbeitsbild (Fuelivo) war auf jedem
  Viewport vorgeladen, weil React jedes nicht-lazy `<img>` der Hülle vorlädt. Auf dem
  Desktop liegt es unter der ersten Ansicht (bei 1440 x 900 ab y = 1153), mobil ist es
  der LCP. Jetzt lädt es sich nur in der mobilen Shell vor (`preloadMedia` in
  `ProjectShot`, mit `fetchpriority="high"`). Der CSS-Chunk war die Blog-Kursive, siehe
  oben.
- **Luft unter den Budgets (HOME-123, 01.12.2026):** JavaScript lag bei 185,8 von 186 KB,
  CSS bei 33,9 von 34 KB, jeder neue PR riss ein Budget. Gemessen ist gegen `main` nach
  PR #51 (Werkbank schon nachgeladen: JS 184,4, CSS 32,0 KB). Zwei Änderungen, beide
  ohne sichtbaren Unterschied (Screenshots auf 1440 x 900, 1280 x 720 und 390 x 844 zu
  Tag, Dämmerung und Nacht, mit und ohne offenes Fenster):
  - CSS 32,0 -> 28,7 KB: Nexts Standard-Browserliste enthält Firefox 111, der `oklch()`
    nicht kennt. Lightning CSS schrieb deshalb jede Farbe doppelt, als Hex-Rückfall und
    als `lab()` in einem `@supports`-Block. Die Browserliste in `package.json` setzt
    Firefox 113 (Mai 2023, erstes Firefox mit `oklch()`) als Untergrenze, sonst Nexts
    Standard (Chrome und Edge 111, Safari 16.4). Abweichung der Screenshots: höchstens
    2 von 255 je Farbkanal (Rundung).
  - JavaScript 184,4 -> 176,8 KB: Die App-Fenster (Papierkorb, Zeitmaschine, Über dieses
    System, Systembericht, Tageszeit, Benutzer, Bedienungshilfen, Demo, Werkbank) öffnen
    nur auf Klick. Ihr Code ist ein eigener Chunk (`AppWindows`), den `Apps` nach dem
    Load-Event im Leerlauf lädt, oder sofort, wenn vorher eine App aufgeht. Screenshots
    pixelgleich.
- **INP und Ziehen, erstmals gemessen am 01.12.2026:** Playwright-Chromium (headless)
  gegen `next start`, CPU 4x verlangsamt, längste Event-Dauer je Interaktion aus
  `PerformanceObserver` (`event`, ab 16 ms). Desktop: Dock-Klick 32 bis 72 ms (der erste
  am längsten), Fenster ein- und ausklappen 32 bis 40 ms, Systemmenü öffnen 40 ms und mit
  Escape schließen 32 ms. Mobil: "Wohin?"-Pille 80 ms, Zeile darin 64 ms. Ziehen eines
  Fensters (120 Mausschritte): 119 Frames, alle 16,7 ms, kein Long Animation Frame, auch
  mit CPU 6x. Ein echtes Telefon kann langsamer sein; nachmessen mit der
  Web-Vitals-Erweiterung oder dem Performance-Panel, wenn sich Dock, Fenster oder
  "Wohin?" ändern.
- **Routen-CSS und mobiles LCP (HOME-122, HOME-133, 02.12.2026):** Gemessen gegen
  `main` nach PR #63, lokal mit `next start`, Lighthouse 13.6 je drei Läufe (Median).
  - CSS 29,5 -> 21,7 KB: `blog.css`, `pages.css`, `belegung.css` und `not-found.css`
    stehen nicht mehr im globalen Stylesheet. Jede liegt in einem eigenen Chunk hinter
    `next/dynamic` (`src/components/os/RouteCss.tsx`) und kommt mit der Komponente,
    die sie braucht: direkt aufgerufen steht der Link im `<head>`, bei einer
    Client-Navigation wartet die Route auf den Chunk samt CSS, und das Prefetching der
    Links auf `/` lädt nur den kleinen Loader, also kein ungenutzter Preload (HOME-69).
    Die Chunks stehen in der Kaskade nach dem globalen Stylesheet; Shell-Regeln für
    Klassen einer Route gehören deshalb in deren Stylesheet (die Polster der 404).
    Budget auf 24 KB verschärft.
  - Bilder mobil: `sizes` der Arbeitsbilder nennt jetzt die gerenderte Breite (100vw
    minus 52 px, zweispaltig 50vw minus 62 px) statt 100vw. Bei 390 x 844 mit 3x
    72,8 -> 64,0 KB, mit 2x 48,4 -> 42,5 KB, Desktop unverändert 43,8 KB (DevTools
    "Slow 4G", bis Load-Event plus 4 s, mit Headern). Mit 3x bleibt das Budget
    gerissen, solange alle vier Bilder vor dem Load-Event laden (HOME-172).
  - Lighthouse: mobil LCP 3,55 -> 3,48 s (FCP 1,20 -> 1,05 s), Desktop 0,32 -> 0,29 s.
    Das LCP-Element mobil ist das Fuelivo-Bild (12,5 KB, vorgeladen mit hoher
    Priorität, im ersten Dokument auffindbar). Lighthouse simuliert das LCP aus allen
    Anfragen, die im echten Lauf vor dem LCP fertig sind, und das ist lokal fast alles:
    HTML 53 KB, CSS, beide Schriften 127 KB und das ganze JavaScript 178 KB, weil die
    Skripte laufen, bevor der erste Frame gezeichnet ist. Das Bild selbst kostet in der
    Simulation 0,6 s; die übrigen Bytes setzen die Grenze. Mit gesperrtem JavaScript
    rechnet Lighthouse 2,9 s, ohne Webfonts 3,2 s. 2,5 s aus `MOBIL-FEINPLANUNG.md`
    sind ohne Verzicht auf Schriften oder JavaScript im kritischen Pfad nicht
    erreichbar; Entscheidung in Plane (HOME-170).
- **Einzelnes Bild:** Das Budget liegt bewusst über dem Ist-Wert, damit Case Studies
  größere Visuals bekommen können (K1). Bilder unterhalb des ersten Viewports laden lazy
  (`tests/e2e/loading.spec.ts`).
- **Bilder:** Mobil laden bis kurz nach dem Load-Event alle vier Arbeitsbilder (64 KB),
  weil Chrome Lazy Loading großzügig vorzieht; die 35 KB vom 01.12. hingen am Zeitpunkt
  der Messung. Das Budget ist mobil so nicht zu halten; offener Befund aus HOME-80.
- **CLS beim ersten Aufruf (HOME-124, HOME-145):** Kommt das HTML in Teilen an (langsame
  Verbindung, ein Server, der gerade seinen ersten Request bearbeitet, ein ausgelasteter
  CI-Rechner), malt Chromium den ersten Teil schon allein. Die Seite ist dann kürzer,
  und die Blobs der Tapete stehen bei Prozentwerten der Seitenhöhe (`.wall` füllt den
  `body`). Kam der Rest, sprangen sie: nachgestellt mit einer Pause vor `#arbeit` CLS
  0,97 auf dem Desktop und 1,0 mobil, die gemessenen 0,93 und 0,31 (Quelle in Lighthouse:
  `div.blob.b4`) passen dazu. PR #59 hielt den ersten Paint mit `<link rel="expect"
blocking="render">` an, was Firefox nicht kennt. Seit HOME-151 steht die seitenlange
  Ebene der Tapete (`.wall`) als letztes Element der statischen Hülle im DOM: Ihre
  Blobs gibt es erst, wenn die Seite ihre Höhe hat; auf einer halb angekommenen Seite
  fehlen sie kurz und erscheinen dann an ihrem Platz, statt zu springen. Die fixierte
  Ebene (`.wall-fx`) hängt nicht an der Seitenhöhe und bleibt vorn. `rel="expect"` ist
  wieder weg: Es verhinderte nur noch dieses kurze Bild ohne Blobs und hielt dafür den
  ersten Paint bis zum Ende der Hülle auf. Fertige Seite unverändert (Screenshots
  1440 x 900, 1280 x 720, 390 x 844, Viewport und ganze Seite, Tag und Nacht, Start und
  Case Study, in Chromium, Firefox und WebKit pixelgleich bis auf Kantenglättung
  einzelner Schriftzüge). Automatisch: `tests/e2e/layout-shift.spec.ts` startet einen
  eigenen, kalten `next start` hinter einem Proxy, der das HTML vor `#arbeit` 1,5 s
  anhält, verfolgt die Blobs Bild für Bild (in jedem Browser) und misst in Chromium
  zusätzlich CLS; läuft in `desktop`, `mobile`, `desktop-firefox` und `desktop-webkit`.
- **LCP** hat 0,03 s Spielraum für Messrauschen; ein Lauf darüber ist ein Befund, keine
  Toleranz.
- **OG-Bild:** WhatsApp und andere Messenger zeigen größere Vorschaubilder nicht an. Das
  Budget ist heute verfehlt; der Befund steht in Plane.
