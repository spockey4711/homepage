# Qualitätskriterien

Maßstab für jede Änderung an der Seite, unabhängig von Wettbewerben. Die Gliederung folgt
dem Awwwards-Raster (Design, Usability, Creativity, Content, Developer), die Kriterien sind
aber so formuliert, dass man sie mit Ja oder Nein beantworten kann. Was hier steht, gilt
für jede Richtung der Seite: Die Grundsatzfrage Desktop-Metapher oder One-Pager (HOME-75)
ist offen, und kein Kriterium setzt eine der beiden voraus.

Einzelbefunde (konkrete Fehler, Ideen) stehen als Work Items in Plane, nicht hier. Regeln,
die schon an anderer Stelle festgelegt sind, werden nur verlinkt: `AGENTS.md`, die ADRs in
`docs/adr/` und `docs/MOBIL-FEINPLANUNG.md`.

## So wird geprüft

- Jedes Kriterium hat eine Kennung (D1, U1, ...), damit Plane-Items und PRs darauf
  verweisen können.
- **Automatisch:** Ein Test in `tests/unit` oder `tests/e2e` prüft das Kriterium ganz oder
  teilweise; `pnpm check` lässt ihn laufen. Teilweise geprüfte Kriterien sagen, was fehlt.
- **Noch nicht automatisch:** Bis es einen Test gibt, wird das Kriterium vor dem PR von Hand
  geprüft, auf allen Referenz-Viewports und in allen vier Tagesphasen (`?zeit=`), wo es
  sichtbar ist. Wer einen Test dafür schreibt, trägt ihn hier ein.
- Eine Änderung, die ein Kriterium verletzt, ist nicht fertig. Eine bewusste Ausnahme
  steht mit Begründung im PR und als Plane-Item.

## Referenz-Viewports

Auf diesen Größen muss die Seite pixelgenau stimmen. Die Shell-Grenze (ab 1024 x 600
Desktop) legt ADR 0005 fest.

| Viewport    | Shell   | Steht für               | Playwright-Projekt                   |
| ----------- | ------- | ----------------------- | ------------------------------------ |
| 390 x 844   | Mobil   | aktuelles Telefon       | `mobile` (dazu `mobile-webkit`)      |
| 1280 x 720  | Desktop | kleiner Laptop          | fehlt, noch nicht automatisch        |
| 1366 x 630  | Desktop | flacher Laptop, Browser | `laptop-short` (nur @layout/@mobile) |
| 1440 x 900  | Desktop | Standard-Laptop         | `desktop`                            |
| 1920 x 1080 | Desktop | externer Monitor        | fehlt, noch nicht automatisch        |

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
  Kontaktzeilen. Abgeschnittener Text im Allgemeinen: noch nicht automatisch.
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
  horizontaler Scroll). Für die Desktop-Anordnung und die übrigen Bereiche noch nicht
  automatisch.
- **D4 Konsistente Icons und Badges.** Alle Icons stammen aus einem System: gleiche
  Strichstärke oder gleicher Clay-Stil, gleiches Raster, gleiche optische Größe auf
  derselben Ebene. Badges (Zähler, Tags, Chips) haben je Typ eine Form, eine Größe und
  eine Position.
  Noch nicht automatisch.
- **D5 Pixel-Perfektion.** Auf jedem Referenz-Viewport und in jeder Tagesphase: keine
  halben Pixel an Kanten, keine verschwommenen Rastergrafiken, keine abgeschnittenen
  Elemente, Tabellenspalten bündig, Bilder im richtigen Seitenverhältnis.
  Noch nicht automatisch (kein visueller Regressionstest).
- **D6 Tagesphasen.** Jede Tagesphase ist ein fertiges Design, keine Variante zweiter
  Klasse: Kontrast (siehe X3), Glas, Schatten und Bilder stimmen in allen vier.
  Automatisch: teilweise. Kontrast über `tests/e2e/tageszeit.spec.ts` und
  `tests/e2e/mobile-glass.spec.ts`, Schatten über `tests/e2e/schatten.spec.ts`. Die
  Optik insgesamt: noch nicht automatisch.

## Usability

- **U1 Navigation.** Jeder Bereich ist von überall in höchstens zwei Schritten erreichbar,
  und man sieht jederzeit, wo man ist. Ein Bedienelement, das ein Verhalten verspricht
  (Dock, Icon, Fensterknopf, Menüeintrag), hält es: jeder Klick hat eine sichtbare
  Wirkung.
  Automatisch: teilweise. `tests/e2e/os.spec.ts` (Dock, Systemmenü),
  `tests/e2e/mobile-nav.spec.ts` (Pille, "Wohin?"). "Jeder Klick hat sichtbare Wirkung":
  noch nicht automatisch.
- **U2 Klickziele.** Mindestens 24 x 24 CSS-Pixel (WCAG 2.2 AA, 2.5.8), auf Touch-Geräten
  mindestens 44 x 44. Was wie ein Link oder Knopf aussieht, ist einer, und was klickbar
  ist, sieht so aus (z. B. Projekt-Screenshots).
  Noch nicht automatisch. Die axe-Regel `target-size` ist standardmäßig aus und müsste in
  den Seiten-Scans (siehe X3) eingeschaltet werden; 44 x 44 mobil und "sieht klickbar aus"
  brauchen eigene Tests.
- **U3 Keine Sackgassen.** Jede Seite und jedes Fenster hat am Ende einen Weg weiter
  (nächster Inhalt, Übersicht, Start). Zurück (Browser, System, Escape) führt dorthin,
  woher man kam.
  Automatisch: teilweise. History-Layer und Zurück in `tests/e2e/mobile-nav.spec.ts`,
  `tests/e2e/mobile-sheets.spec.ts`, `tests/e2e/mobile-case.spec.ts`,
  `tests/e2e/os.spec.ts`; die 404-Seite in `tests/e2e/not-found.spec.ts`. "Ein Weg weiter
  am Ende": noch nicht automatisch.
- **U4 Keine leeren Ziele.** Nichts Verlinktes ist leer oder Platzhalter: Ein Bereich ohne
  Inhalt (z. B. ein Blog ohne Einträge, eine Zeitmaschinen-Version ohne Bild) wird nicht
  verlinkt, bis er Inhalt hat. Keine `[...]`-Platzhalter auf öffentlich verlinkten Seiten.
  Noch nicht automatisch.
- **U5 Tastatur.** Alles ist mit der Tastatur erreichbar und bedienbar, in sinnvoller
  Reihenfolge, mit sichtbarem Fokus; Menüs und Popover folgen dem passenden ARIA-Muster
  (Pfeiltasten, Escape, Fokus zurück auf den Auslöser). Nichts braucht Ziehen.
  Automatisch: teilweise, je Funktion (z. B. `tests/e2e/tageszeit.spec.ts`,
  `tests/e2e/bedienungshilfen.spec.ts`, `tests/e2e/mobile-nav.spec.ts`,
  `tests/e2e/werkbank.spec.ts`). Ein vollständiger Tab-Durchlauf der Startseite: noch
  nicht automatisch.
- **U6 Mobil.** Mobil gelten die Regeln aus ADR 0005 und `docs/MOBIL-FEINPLANUNG.md`:
  Navigation im Daumenbereich, Zurück ohne Gesten, kein horizontaler Scroll, kein Zoom
  beim Fokus auf Eingabefelder, höchstens drei geblurrte Elemente im Bild.
  Automatisch: `tests/e2e/layout.spec.ts`, `tests/e2e/mobile-*.spec.ts`,
  `tests/e2e/boot.spec.ts`, auf `mobile`, `mobile-webkit` und den Grenzfall-Projekten.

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
  Automatisch: teilweise. Gerüst und Kennzahlen in `tests/unit/content.test.ts`. Anzahl und
  Lage der Visuals: noch nicht automatisch.
- **K2 Sprache.** Jede Seite hat genau eine Sprache, und `lang` stimmt mit ihr überein.
  Gibt es eine zweite Sprache, ist sie vollständig (keine halb übersetzte Seite). Sichtbare
  Texte schreibt Yannik (`AGENTS.md`), ohne Halbgeviert- und Geviertstriche und ohne Emoji.
  Automatisch: teilweise. Striche, Emoji, NDA-Projekt in `tests/unit/content.test.ts`;
  `lang` und Vollständigkeit einer zweiten Sprache: noch nicht automatisch.
- **K3 Fakten stimmen.** Projekte, Daten und Links kommen aus `src/content/*.ts` und
  folgen den Projektregeln in `AGENTS.md`; externe Links nur über https.
  Automatisch: `tests/unit/content.test.ts`, `tests/unit/seo.test.ts`.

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
  einzelne Fenster in `tests/e2e/bedienungshilfen.spec.ts`, `benutzer.spec.ts`,
  `belegung.spec.ts`, `blog.spec.ts`, `hallo.spec.ts`, `systembericht.spec.ts`,
  `werkbank.spec.ts`, `schatten.spec.ts`, `not-found.spec.ts`. Kontrast auf der Tapete
  sieht axe nicht zuverlässig (Kommentar in `tageszeit.spec.ts`), dort helfen nur
  Pixelmessungen. Case-Study-Seiten und Rechtliches: noch nicht automatisch.
- **X4 Performance.** Die Budgets unten gelten. Keine Konsolenfehler, keine Warnungen
  über ungenutzte Preloads, keine 4xx- oder 5xx-Antwort beim Laden einer verlinkten Seite.
  Automatisch: teilweise. Konsolenfehler auf `/` in `tests/e2e/os.spec.ts`, Schriftkerne
  und Lazy Loading in `tests/e2e/loading.spec.ts`, Blur-Budget in
  `tests/e2e/mobile-glass.spec.ts`. Die Budgets selbst: noch nicht automatisch.
- **X5 Responsive.** Auf allen Referenz-Viewports und Grenzfällen genau eine Shell, kein
  horizontaler Scroll, nichts außerhalb des Viewports, was dorthin gehört.
  Automatisch: `tests/e2e/layout.spec.ts`, `tests/unit/shell-media.test.ts`; 1280 x 720
  und 1920 x 1080 fehlen (siehe Referenz-Viewports).
- **X6 Meta.** Favicon (SVG und PNG-Fallback), Apple-Touch-Icon, Web-App-Manifest,
  `theme-color` passend zur Tagesphase oder zur Grundfarbe, OG- und Twitter-Bild als PNG
  in 1200 x 630.
  Automatisch: teilweise. OG- und Twitter-Bild in `tests/e2e/seo.spec.ts`. Favicon,
  Manifest, `theme-color`: noch nicht automatisch.

## Performance-Budgets

Ausgangswerte sind die Ist-Werte der Live-Seite vom 01.12.2026. Ein Budget darf nur
strenger werden, nie lockerer; wer es lockern will, begründet das in einem ADR.

| Messgröße                            | Budget           | Ist 01.12.2026 |
| ------------------------------------ | ---------------- | -------------- |
| LCP `/`, kalt, Slow 4G, CPU 4x       | höchstens 2,0 s  | 1,97 s         |
| CLS `/`                              | höchstens 0,01   | 0,01           |
| JavaScript beim Laden von `/` (gzip) | höchstens 186 KB | 186 KB         |
| Lighthouse Accessibility             | 100              | 100            |
| Lighthouse SEO                       | 100              | 100            |
| Lighthouse Best Practices            | 100              | 100            |
| OG- und Twitter-Bild                 | höchstens 300 KB | 723 KB         |

- **Messung:** Chrome DevTools bzw. Lighthouse gegen den Produktions-Build (`pnpm build`,
  dann `pnpm start`) oder die Beta, Cache deaktiviert, Netzwerk "Slow 4G", CPU 4x
  verlangsamt. LCP ist der Median aus drei Läufen. JavaScript zählt alle Skripte, die bis
  zum Ende des Ladens übertragen werden (Spalte "Transferred" im Netzwerk-Tab).
- **LCP** hat 0,03 s Spielraum für Messrauschen; ein Lauf darüber ist ein Befund, keine
  Toleranz.
- **OG-Bild:** WhatsApp und andere Messenger zeigen größere Vorschaubilder nicht an. Das
  Budget ist heute verfehlt; der Befund steht in Plane.
- Noch nicht automatisch. Kandidaten: Lighthouse CI im Gate, ein Größencheck auf
  `.next/static` nach `pnpm build`.
