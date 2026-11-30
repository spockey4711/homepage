# ywOS mobil: Feinplanung

Stand 2026-11-28. Grundlage: `docs/MOBIL.md` (4b, 4c, 6), Prototyp A "Oberfläche", aus dem Prototyp "Anmeldung" nur (beide nicht im Repo) "Wohin?"-Suche und Login-Optik. Status: Plan, Annahmen in Abschnitt 11 bestätigt.

Kurzfassung:

- Mobil bekommt **keine zweite Seite**. Ein DOM für alle Inhalte, die Mobil-Shell ordnet per CSS neu an und ergänzt wenige kleine "Mobil-Slots".
- Statt Menüleiste und Dock gibt es mobil nur die **ywOS-Pille**. Sie öffnet "Wohin?": Bereiche, Projekte, Programme, Live-Suche mit Suchfeld im Daumenbereich.
- **Case Study** bleibt bei den bestehenden Routen (`@modal`-Intercept und Direktaufruf). Mobil als Vollbild, das aus der Karte aufzieht, eigene CSS-Lösung statt React `<ViewTransition>`.
- **Ladescreen** komplett im `<head>`-Skript und CSS, speichert nichts, endet nach höchstens 1 s selbst, kein Einfluss auf SSR/SEO.
- **Breakpoint:** Desktop ab `1024 x 600`, darunter Mobil, ab 600 px Breite zweispaltig.
- **Seitenlänge** bei 390 px: höchstens 4.300 px, ursprünglich 4.200 (ADR 0005, Abweichungen; Prototyp A geschätzt 6.000 bis 6.500 px).

## 1. Ziele und Messkriterien

| Ziel                     | Kriterium                                                                                                                  | Prüfung                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 5-Sekunden-Test          | Bei 390 x 844 und 360 x 640 liegen h1, Faktenzeile und Pille ohne Scrollen vollständig im Viewport, ohne Überlappung       | Playwright (Bounding Boxes) plus manueller Test mit 3 fremden Personen |
| Max. 2 Taps              | 4 Hauptprojekte mit 1 Tap (ganze Karte ist Link), alle 14 Finder-Einträge mit 2 Taps (Pille, Treffer oder Ordner, Eintrag) | Playwright `tap()`                                                     |
| Daumenzone               | Pille, Suchfeld, Zurück-Pille mit Mittelpunkt bei y >= 0,66 x Viewport-Höhe, Trefferflächen >= 44 x 44 px                  | Playwright                                                             |
| Seitenlänge              | `scrollHeight` <= 4.300 px bei 390 x 844 (Finder eingeklappt), <= 3.600 px bei 820 x 1180                                  | Playwright mit festem Budget                                           |
| Kein horizontaler Scroll | bei 360, 390, 430, 820 und 844 quer                                                                                        | Playwright                                                             |
| Zurück ohne Gesten       | jede Ansicht hat sichtbaren Zurück/Schließen-Knopf, Browser- und System-Zurück schließen sie                               | Playwright                                                             |
| Performance              | Lighthouse mobil: LCP <= 2,5 s, CLS <= 0,05, TBT <= 200 ms, INP <= 200 ms, Mobil-JS zusätzlich <= 15 KB gz                 | Lighthouse, `next build`                                               |

**Baseline** (Task 0, 28.11., Chromium mit Touch, `?zeit=12:00`, `document.documentElement.scrollHeight` und Höhe je Abschnitt in px):

| Stand             | Viewport   | Seite | Start | Arbeit | Finder | Über mich + Kontakt | Ende/Fußzeile |
| ----------------- | ---------- | ----- | ----- | ------ | ------ | ------------------- | ------------- |
| Prototyp A        | 390 x 844  | 6.003 | 694   | 2.190  | 860    | 1.412 + 455         | 309 + 69      |
| Prototyp A        | 820 x 1180 | 4.712 | 820   | 1.296  | 880    | 848 + 475           | 309 + 69      |
| `feat/nextjs-app` | 390 x 844  | 6.177 | 1.292 | 2.085  | 1.260  | 1.311               | 194           |
| `feat/nextjs-app` | 360 x 640  | 6.257 | 1.325 | 2.062  | 1.281  | 1.359               | 194           |
| `feat/nextjs-app` | 820 x 1180 | 6.868 | 1.242 | 3.056  | 1.218  | 1.151               | 165           |

Auf `feat/nextjs-app` liegt Kontakt im Abschnitt Über mich, der Papierkorb im Start-Bereich. Kein horizontaler Scroll in allen fünf Messungen. Bis 4.200 px fehlen bei 390 px also ca. 2.000 px.

## 2. Abschnitte in Reihenfolge (390 x 844)

Dieselben `section`-Elemente wie am Desktop (`#start`, `#arbeit`, `#dateien`, `#ueber`, `#kontakt`), mobil per CSS neu gestaltet.

| #   | Abschnitt             | Inhalt                                                                                                                                                | Höhe Ziel                    | Änderung gegenüber A                                                                                                                                                 |
| --- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Start (Hero)          | Statuszeile (Glas-Chip "Köln 12:10 · Tag", Platz für die Katze), Name zweizeilig (variable Typo), Faktenzeile, `[Intro, Yannik]`                      | 600 ± 40                     | kein `min-height: 100svh`, Name beginnt bei ca. 100 statt 280 px, "Arbeit" und erster Kartenreiter im ersten Bildschirm sichtbar. Chips mobil ausgeblendet (Frage 4) |
| 2   | Arbeit                | h2 und 4 Karten: Reiter, Bild 16:10, Name (h3), Meta-Zeile, Teaser-Satz, Fußzeile mit "Case Study" und externem Link. Ganze Karte ist Case-Study-Link | <= 1.800                     | Stack-Zeile wandert in die Case Study, kleinere Abstände                                                                                                             |
| 3   | Alles andere (Finder) | drei Kacheln: Ordner "fertig 9", "archiv 5", "Browser 2001". Liste eingeklappt, Ordner-Tap klappt auf                                                 | <= 240 (+540 offen)          | bisher war "fertig" immer offen                                                                                                                                      |
| 4   | Über mich             | `[Über mich, Yannik]`, Werdegang 4 Zeilen, Sport-Chips, Systemmonitor kompakt (eine Zeile mit Sparkline und Demo-Hinweis, aufklappbar)                | <= 590                       | Monitor von ca. 480 auf 96 px                                                                                                                                        |
| 5   | Kontakt               | Mail, GitHub, LinkedIn, Lebenslauf (je 52 px), `[Satz, Yannik]`                                                                                       | <= 370                       | engere Abstände                                                                                                                                                      |
| 6   | Ende                  | Papierkorb auf der Tapete, Fußzeile "ywOS 1.0 · personal runtime" (öffnet Über ywOS), Impressum, Datenschutz                                          | <= 280                       | Abstand oben 40 statt 80                                                                                                                                             |
|     | Abstände              | 4 x 40                                                                                                                                                | 160                          |                                                                                                                                                                      |
|     | **Summe**             |                                                                                                                                                       | **ca. 4.040** (Budget 4.200) |                                                                                                                                                                      |

Ab 600 px: Arbeit zweispaltig versetzt, Über mich und Kontakt nebeneinander, Inhalt max. 960 px.

Mobil per CSS ausgeblendet (bleibt im DOM, Desktop unverändert): Desktop-Icons, Fensterknöpfe und Griffe, Monitor als Start-Fenster, Menüleiste, Dock.

## 3. Ladescreen

**Optik:** Login-Optik aus `anmeldung` ohne Passwortfeld: Clay-Blob "YW", darunter "Yannik Wünker" (als `<p>`, keine Überschrift), "Wünkernel lädt" (aus `site.ts`), dünner Fortschrittsbalken, aktuelle Tageszeit-Tapete hinter `--glass-strong`. Kein Terminal-Look, keine Bootzeilen.

**Erscheint nur, wenn alle Bedingungen gelten:**

1. Pfad ist `/` (Deep Links zeigen sofort Inhalt).
2. Navigationstyp `navigate` (kein Reload, kein Zurück/Vor).
3. `document.referrer` nicht von derselben Origin.
4. Mobil-Media-Query trifft zu (Desktop: Frage 1).
5. Kein `prefers-reduced-motion: reduce`.
6. Nicht `document.prerendering`, nicht `navigator.webdriver` (Ausnahme `?boot=1` für Tests).

**Ohne sessionStorage:** "Einmal pro Besuch" ergibt sich aus 2 und 3. Ein Speicher-Flag für einen kosmetischen Effekt wäre nach § 25 TDDDG nicht unbedingt erforderlich.

**Dauer:** gesamt höchstens 1 s. Blob 520 ms, Balken 600 ms ab 100 ms, Ausblenden 180 ms ab 750 ms als reine CSS-Animation (`forwards`, am Ende `visibility: hidden`), also auch bei hängender Hydration.

**Überspringen:** `pointerdown`/`keydown` (einmalig, capture) setzt `data-boot="done"`, der Tap löst darunter nichts aus.

**Ohne JS / reduced motion:** kein Ladescreen, Inhalt sofort da.

**SSR, LCP, SEO:**

- Markup (ca. 400 Byte) immer server-gerendert als erstes Kind von `<body>`, `aria-hidden="true"`, standardmäßig `display: none`.
- Ein Inline-Skript im `<head>` (wie `phaseBootScript`) entscheidet vor dem ersten Paint und setzt `<html data-boot="on">`.
- Inhalt darunter wird normal und deckend gerendert, keine Einblendung auf Hero oder Name. Abnahme: LCP mit und ohne `?boot=1` weniger als 50 ms auseinander. Speed Index wird bewusst etwas schlechter.
- Fixed-Overlay, also kein CLS. Overlay ohne Überschrift und Link.
- Nach dem Ende `data-boot` per `animationend` entfernen (bfcache).
- Logik als reine Funktion `shouldBoot(env)`, per `toString()` ins Inline-Skript serialisiert, unit-getestet.

## 4. Navigation: ywOS-Pille und "Wohin?"

**Pille** (ersetzt mobil Menüleiste und Dock):

- Unten mittig, `bottom: calc(12px + env(safe-area-inset-bottom))`, 56 px hoch: Blob "yw", "ywOS", Trenner, aktueller Bereich, Chevron.
- `<nav aria-label="Hauptnavigation">` mit `<button aria-haspopup="dialog" aria-expanded aria-controls="wohin">`, Name "ywOS, Wohin? Aktuell: Arbeit".
- Aktueller Bereich aus dem bestehenden `ScrollSpy`, Label-Wechsel 240 ms nach oben, keine Live-Region.
- Ohne JS ausgeblendet, stattdessen Bereichsnavigation in der Fußzeile.

**"Wohin?"-Panel:**

- Natives `<dialog>` mit `showModal()` (Fokusfalle, inerter Hintergrund, Escape).
- Unten verankert, max. 520 px breit, Glas, Ecken 28 px. Von oben nach unten:
  1. Titel "Wohin?" (h2, `tabindex=-1`) und Schließen-X
  2. Bereiche als 5 Chips, aktueller mit `aria-current="location"`
  3. Projekte: 4 Hauptprojekte als Zeilen, dazu "Alle 14 im Finder"
  4. Programme: Papierkorb, Browser 2001, Über ywOS
  5. Impressum, Datenschutz (klein)
  6. Suchfeld ganz unten im Daumenbereich
- Passt bei 390 x 844 ohne Scrollen, auf kleineren Geräten scrollt nur die Liste.
- Zustände: zu, offen ohne Suche (gruppiert), Suche aktiv (flache Trefferliste mit `<mark>`), keine Treffer ("Nichts gefunden für „…“."), Tastatur offen.

**Suche** (`src/lib/search/`, unit-getestet):

- Index: Bereiche, Hauptprojekte, alle Finder-Einträge (Dubletten zeigen auf die Case Study), Programme, Rechtsseiten. Schlagwörter aus `stack` und optionalen `keywords` in `projects.ts`.
- Normalisierung: klein, ohne Diakritika ("uber" findet "Über"), jedes Token als Teilstring.
- Ranking: Namensanfang vor Name enthält vor Schlagwort. Ca. 40 Einträge, kein Debounce, Index serverseitig gebaut.

**Aktionen und History:**

- Bereich: Panel schließen, weich zum Abschnitt scrollen, Fokus auf dessen h2.
- Projekt: `router.replace("/projekte/<slug>", { scroll: false })`, Zurück führt zur Startseite, nicht ins Panel.
- Programm: Panel-Eintrag per `replaceState` durch das Programm-Sheet ersetzt.
- Öffnen legt einen History-Eintrag an (`pushState` ohne URL-Änderung; Next 16.4 übernimmt seine internen Daten selbst, kein Reload). `popstate` schließt, X/Scrim/Escape rufen `history.back()` auf. Als Hook `useHistoryLayer`, auch für Sheets.

**Tastatur und Screenreader:**

- Fokus beim Öffnen: bei `pointer: coarse` auf den Titel (Tastatur verdeckt nicht sofort), bei feinem Zeiger ins Suchfeld.
- Pfeiltasten durch Treffer, Enter öffnet den ersten, Escape leert erst, schließt dann.
- `<search>`, `input type="search"` mit sr-only-Label, `role="status"` mit Trefferzahl (300 ms entprellt), Fokus beim Schließen zurück auf die Pille.

**Bildschirmtastatur iOS:**

- Eingabe mindestens 16 px (kein Zoom), `enterkeyhint="go"`, Autokorrektur aus.
- Panel-Unterkante `calc(safe + 12px + var(--kb))`, `--kb` aus `visualViewport`. Kein `interactive-widget=resizes-content`.
- Seite darunter `overflow: hidden` während offen, Wischen in der Liste schließt die Tastatur.

## 5. Case Study mobil

**Routen unverändert** (ADR 0001): aus der Seite per `Link scroll={false}` auf `/projekte/<slug>`, abgefangen von `@modal`, Startseite bleibt gemountet. Direktaufruf rendert die Seite server-seitig, mobil optisch wie das Overlay.

**Darstellung:**

- `.fwin-case` mobil `position: fixed; inset: 0`, eigener Scroller, deckender Glas-Hintergrund, Titelleiste wird Reiterzeile (Blur erst nach 8 px Scroll).
- **Zurück-Pille unten** an der Stelle der ywOS-Pille, mit Text "Zurück". Auf der Direktseite an derselben Stelle "Übersicht" auf `/#arbeit`.
- Am Ende "Nächstes Projekt: <Name>" mit `replace`, Zurück führt immer zur Startseite.
- Mobil modal: neue Fähigkeit `modalWindows: true`, `aria-modal`, `#main` und Mobil-Chrome `inert`, Scroll gesperrt. Desktop bleibt nicht-modal.

**Aufziehen ohne React `<ViewTransition>`** (geteilte Namen funktionieren beim Intercept nicht, weil die Karte gemountet bleibt; iOS animiert Zurück selbst):

- `CaseOrigin` misst beim Klick das Kartenrechteck und schreibt `--cs-from-*` auf `<html>`.
- Öffnen: `clip-path: inset(var(--cs-from-*) round 22px)` nach `inset(0)`, 420 ms ease-out, Inhalt ab 120 ms eingeblendet. Ohne Variablen einfache Einblendung von unten.
- Schließen per Zurück-Pille: 320 ms zurück zur Karte, dann `router.back()`. Per Browser-Zurück oder Geste sofort.

**Scroll und Fokus:** Startseite wird nicht neu gemountet, Scrollposition bleibt erhalten. Fokus zurück auf den Auslöser bzw. den Case-Study-Link der Karte. Innerer Scroller startet je Case Study oben.

## 6. Easter Eggs mobil

| Egg          | Platz                                                                            | Logik                                                                                                                                                                                                                         |
| ------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Katze        | Start neben dem Uhr-Chip im Hero (Frage 2), weitere Plätze auf den Kartenreitern | `pickPerch()` wählt nur vollständig sichtbare Plätze, nie hinter der Pille oder der Safe Area. Ohne Ziel nur "miau", scrollt nie. Nicht gerenderter Platz: Umzug ohne Animation auf den ersten sichtbaren. Nachts schläft sie |
| Papierkorb   | Seitenende über der Fußzeile, zusätzlich in Wohin                                | bestehendes `Trash` mobil als Bottom-Sheet (max. 85dvh, modal, History-Layer), "Leeren" verweigert                                                                                                                            |
| Browser 2001 | Kachel im Finder, zusätzlich in Wohin                                            | mobil direkt `/2001` als ganze Seite statt iframe                                                                                                                                                                             |
| Über ywOS    | Fußzeile "ywOS 1.0 · personal runtime", zusätzlich in Wohin                      | `About` als Sheet, Fenster-Zeilen mobil ausgeblendet, "Wünkernel 1.0" sichtbar                                                                                                                                                |

## 7. Breakpoints, Tablet, zwei Shells ohne Flackern

**Media Queries:**

- Desktop: `(min-width: 1024px) and (min-height: 600px)`
- Mobil: `(max-width: 1023.98px), (max-height: 599.98px)`
- Zweispaltig in Mobil: `(min-width: 600px)`

600 statt 700 als Höhe: Laptops mit 1366 x 768 haben in Chrome nur ca. 630 px Viewport, iPad mini quer ca. 690.

| Gerät                      | Viewport             | Shell                         |
| -------------------------- | -------------------- | ----------------------------- |
| iPhone hoch                | 390 x 844            | Mobil, einspaltig             |
| iPhone SE, kleines Android | 375 x 667, 360 x 640 | Mobil, einspaltig             |
| Telefon quer               | 844 x 390            | Mobil, zweispaltig            |
| iPad hoch                  | 820 x 1100           | Mobil, zweispaltig            |
| iPad Split View 1/2        | 590 x 1100           | Mobil, einspaltig             |
| iPad quer                  | 1180 x 760           | Desktop mit Touch-Anpassungen |
| iPad mini quer             | 1133 x 690           | Desktop                       |
| Laptop 1366 x 768          | 1366 x 630           | Desktop                       |

- `SHELL_MEDIA` in `src/shells/config.ts` ist die Quelle, ein Unit-Test vergleicht die `@media`-Köpfe beider `shell.css` damit. `sizes` für Bilder aus einer Konstanten.
- Desktop mit Touch (`pointer: coarse`): Trefferflächen >= 44 px, nichts nur per Hover, Fenster ziehen per Pointer Events.

**Zwei Shells:** Chrome beider Shells server-gerendert und per CSS umgeschaltet (je ca. 1,5 KB gz, Behaviors nur in der aktiven Shell). Seiteninhalt **nicht doppelt** rendern (doppelte IDs, zwei h1, doppelte Fenster-Registrierung, doppelte Bilder). Stattdessen ein DOM plus kleine Mobil-Slots (`only-mobile`, ohne IDs und Überschriften, je < 1 KB). Regel für ADR 0005: keine Verzweigung im JSX nach Shell für sichtbaren Inhalt; Verhalten nach dem Mount über `useShellCapabilities()`. Der `SheetStack` der Zwischenlösung entfällt.

## 8. Gesten und Bewegung

**Gesten:** nur Tippen, Scrollen, Pinch-Zoom und native Zurück-Gesten. Keine eigenen Wischgesten in v1.

**Easings:** `--ease-out` `(.2,.8,.2,1)`, `--ease-in` `(.5,0,.75,0)`, `--ease-in-out` `(.6,0,.2,1)`, neu `--ease-sheet` `(.32,.72,0,1)`. Mobil `--dur-3: 420ms`.

| Was                           | Dauer, Easing                                                              |
| ----------------------------- | -------------------------------------------------------------------------- |
| Ladescreen                    | Blob 520 ms ease-out, Balken 600 ms ease-in-out, Ausblenden 180 ms ease-in |
| Pille drücken / Label         | `scale(.96)` 140 ms / 240 ms ease-out                                      |
| Wohin öffnen / schließen      | 420 ms ease-sheet / 200 ms ease-in                                         |
| Case Study auf / zu per Knopf | 420 ms ease-out / 320 ms ease-in-out, Browser-Zurück sofort                |
| Sheets                        | 420 ms ease-sheet auf, 240 ms ease-in zu                                   |
| Katze                         | Sprung 640 ms                                                              |

**Reduced Motion:** kein Ladescreen, keine Transforms und clip-paths, nur Überblendungen <= 120 ms, Katze teleportiert, kein Smooth-Scroll, keine Namens-Welle.

**Glas-Budget:**

- Höchstens 3 gleichzeitig sichtbare Elemente mit `backdrop-filter`: Pille, Panel/Sheets (nur offen), Case-Reiterzeile nach dem Scrollen.
- Mitscrollende Karten ohne `backdrop-filter`, neuer Token `--glass-card` (Deckkraft ca. 0,82 je Tageszeit) plus Innenkante und Grain. Kontrast AA neu prüfen.
- Tapete mobil ohne `filter: blur(64px)`, stattdessen `radial-gradient`-Blobs, unbewegt.
- Fallbacks für fehlendes `backdrop-filter` und `prefers-reduced-transparency`, `-webkit-backdrop-filter` immer mitschreiben.
- Messen: Chrome mit 4x CPU-Drosselung (< 5 % ausgelassene Frames, kein Long Task > 50 ms), Safari am echten iPhone.

**Messung (Task 14, 28.11.):** Chromium headless, 390 x 844 bei 3x, Touch, CPU 4x gedrosselt,
`Input.synthesizeScrollGesture` über 3.400 px hinunter und wieder hinauf (1.600 px/s), Frames
per `requestAnimationFrame`, Long Tasks per `PerformanceObserver`. Ergebnis tags und nachts
je zweimal: rund 580 Frames, 0 ausgelassen (0 %), längster Frame 17 ms, kein Long Task.
Höchstens 2 Elemente mit `backdrop-filter` beim Scrollen (Uhr-Chip, Pille), mit offenem
"Wohin?", Sheet oder Case Study höchstens 3 (`tests/e2e/mobile-glass.spec.ts`). Kontrast
mit axe (`color-contrast`) in allen vier Tageszeiten ohne Verstoß. Dazu ein
Performance-Trace in Chrome (chrome-devtools-axi, 390 x 844 bei 3x, CPU 4x): Seite in 4 s
ganz hinunter und zurück gescrollt, 302 gezeichnete und 11 ausgelassene Frames (3,5 %,
Ziel < 5 %), kein Long Task der Seite (der einzige über 50 ms ist der Start des
Profilers selbst). Safari am echten iPhone steht aus (Task 17).

## 9. Barrierefreiheit

- Landmarks: ein `main`, Pille in `nav`, `footer` mit Rechtslinks und Bereichsnavigation, Wohin als `dialog` mit `<search>`, Case Study mobil `role="dialog" aria-modal="true"`, Sheets als `dialog`.
- Überschriften: h1 Name, h2 Abschnitte, h3 Projekte; Ladescreen ohne Überschrift.
- Fokus immer sichtbar, beim Öffnen auf den Titel, beim Schließen zurück zum Auslöser, nach Sprung auf die h2, Skip-Link bleibt.
- Zurück ohne Gesten überall (Zurück-Pille, X, Escape, Browser-Zurück).
- Karte ist Link "Projektname, Case Study", externe Links darin eigene Tab-Stopps.
- Zoom 200 % ohne horizontalen Scroll, Trefferflächen >= 44 px, AA-Kontrast in allen Tageszeiten.

## 10. Umsetzungsschritte

Branch `feat/mobil-oberflaeche` von `feat/nextjs-app`. Jeder Task ein Commit, endet mit grünem `pnpm check`.

Neue Playwright-Projekte: `mobile-small` (360 x 640), `phone-landscape` (844 x 390), `tablet-portrait` (820 x 1180), `tablet-landscape` (1180 x 820, erwartet Desktop), `laptop-short` (1366 x 630, erwartet Desktop), `mobile-webkit` (iPhone 15). Nur Tests mit `@layout`/`@mobile`, Touch per `tap()`.

| #   | Task                                                                                        | Abnahme                                                                                                      |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 0   | ADR 0005 "Mobil-Oberfläche", Baseline-Höhen messen                                          | Zahlen hier eingetragen                                                                                      |
| 1   | Breakpoint 1024 x 600, `SHELL_MEDIA` als Quelle, Unit-Test der Media-Köpfe                  | 1023: Mobil; 1024 x 700 und 1366 x 630: Desktop; iPad quer: Desktop                                          |
| 2   | Fähigkeiten `modalWindows`, `historyLayers`, `catPerchMinWidth`, Hook `useHistoryLayer`     | Desktop unverändert                                                                                          |
| 3   | Ladescreen (`shouldBoot`, BootScreen, Head-Skript)                                          | E2E: `?boot=1` weg nach <= 1,2 s, Tap überspringt, Reload/ohne JS/reduced ohne Screen; LCP-Differenz < 50 ms |
| 4   | Wohin-Index und Matching                                                                    | Unit, volle Zweigabdeckung `match.ts`                                                                        |
| 5   | Pille und Wohin-Panel (ohne Suche), Fußzeilen-Navigation                                    | Menüleiste und Dock mobil weg, Zurück schließt, Daumenzone                                                   |
| 6   | Live-Suche inkl. Tastatur                                                                   | "fuel" + Enter öffnet Fuelivo, Zurück zur Startseite; am iPhone: Feld über Tastatur, kein Zoom               |
| 7   | Hero kompakt                                                                                | 5-Sekunden-Kriterium automatisiert, kein CLS durch die Uhr                                                   |
| 8   | Arbeitskarten als Ganzes klickbar, zweispaltig ab 600, `--glass-card`, SheetStack entfernen | Arbeit <= 1.800 px                                                                                           |
| 9   | Case Study Vollbild, Aufziehen, Zurück-Pille, Nächstes Projekt, Übersicht-Link              | Scrollposition ±2 px erhalten, `#main` inert, kein Doppel-Morph beim iOS-Randwisch                           |
| 10  | Finder eingeklappt mit Browser-Kachel                                                       | <= 240 px eingeklappt, jeder Eintrag in 2 Taps                                                               |
| 11  | Über mich knapper, Monitor kompakt, Kontakt; Seitenlängen-Test scharf                       | <= 4.200 px bei 390, <= 3.600 bei 820                                                                        |
| 12  | Katze nur an sichtbaren Plätzen                                                             | im ersten Viewport, nie hinter der Pille, Tap scrollt nicht                                                  |
| 13  | Papierkorb am Ende, Sheets, Über ywOS, Browser `/2001`                                      | alle drei auch über Wohin                                                                                    |
| 14  | Glas-Budget, Tapete ohne Blur, Fallbacks, reduced motion                                    | <= 3 Blur-Elemente, Lighthouse- und Trace-Ziele                                                              |
| 15  | Name reagiert auf Finger (Neigen optional, Frage 3)                                         | nur CSS-Variablen pro Frame                                                                                  |
| 16  | Aufräumen und Doku (alte Tests, offene Punkte, AGENTS.md, ADR 0002 Verweis)                 | keine toten Klassen                                                                                          |
| 17  | Gerätetest iPhone, Android, iPad hoch/quer, Telefon quer, Tag/Nacht                         | Breakpoint bestätigt oder begründet verschoben                                                               |

Abhängigkeiten: 1 und 2 zuerst; 3 und 4 parallel; 5 und 6 brauchen 2 und 4; 7 bis 11 Layout, Seitenbudget erst nach 11 scharf; 9 braucht 2 und 8; 12 und 13 nach 8 bis 11; 14 zum Schluss.

## 11. Offene Fragen an Yannik

**28.11.: Yannik hat alle Annahmen bestätigt.**

1. Ladescreen auch am Desktop? Annahme: nur mobil.
2. Startplatz der Katze: neben der Uhr im Hero oder auf dem ersten Kartenreiter? Annahme: Hero.
3. Name reagiert auf Finger und Neigung (Neigen braucht unter iOS einen Freigabe-Knopf)? Annahme: nur Finger.
4. Chips im Hero mobil weglassen? Annahme: ja.
5. Werdegang mobil: alle 4 Stationen einzeilig oder nur die zwei aktuellen? Annahme: alle 4.
6. Systemmonitor mobil kompakt oder weglassen? Annahme: kompakt.
7. Name des Finder-Bereichs in Pille und Wohin: "Dateien", "Finder" oder "Alles andere"? Annahme: "Dateien".
8. Teaser-Satz auf den Arbeitskarten mobil? Annahme: ja, ein Satz.
