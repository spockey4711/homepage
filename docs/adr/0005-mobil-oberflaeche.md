# 0005 Mobil-Oberfläche: ein DOM, Pille statt Menüleiste und Dock

Status: angenommen, 2026-11-28

Grundlage: `docs/MOBIL.md` (Entscheidung für Konzept A "Oberfläche" plus "Wohin?" und
Ladescreen aus C), Feinplanung `docs/MOBIL-FEINPLANUNG.md`, Prototyp
"Oberfläche" (nicht im Repo). Ersetzt die Zwischenlösung der Mobil-Shell aus ADR 0002
(Homescreen plus Kartenstapel), nicht die Shell-Architektur selbst.

## Kontext

Die Zwischenlösung stapelt die Desktop-Inhalte untereinander (ca. 6.200 px bei 390 px
Breite, Messung in der Feinplanung, Abschnitt 1) und zeigt Menüleiste und Dock wie am
Desktop. Mobil soll dieselbe Designsprache haben, aber die Bedienlogik eines Telefons:
kurze Seite, Navigation im Daumenbereich, Zurück ohne Gesten.

## Entscheidung

1. **Ein DOM für alle Inhalte.** Startseite, Abschnitte (`#start`, `#arbeit`, `#dateien`,
   `#ueber`, `#kontakt`) und Fenster werden genau einmal gerendert. Die Mobil-Shell ordnet
   sie per CSS neu an. Wo mobil etwas fehlt, kommen kleine Mobil-Slots (`only-mobile`, ohne
   IDs und Überschriften, je unter 1 KB) dazu.
   Regel: **keine Verzweigung im JSX nach Shell für sichtbaren Inhalt.** Verhalten nach dem
   Mount fragt `useShellCapabilities()`.
2. **Breakpoint** Desktop ab `(width >= 1024px) and (height >= 600px)`, sonst Mobil
   (`(width < 1024px), (height < 600px)`), ab 600 px Breite zweispaltig. `SHELL_MEDIA` in `src/shells/config.ts` ist die einzige
   Quelle, ein Unit-Test vergleicht die `@media`-Köpfe beider `shell.css` damit.
3. **Navigation:** mobil keine Menüleiste und kein Dock, nur die ywOS-Pille unten. Sie
   öffnet "Wohin?" als natives `<dialog>` mit Live-Suche (`src/lib/search/`, Index
   serverseitig gebaut).
4. **History-Layer:** Panel, Sheets und die mobile Case Study legen einen History-Eintrag an
   (`useHistoryLayer`), Browser- und System-Zurück schließen sie. Neue Fähigkeiten
   `modalWindows`, `historyLayers`, `catPerchMinWidth` in `ShellCapabilities`.
5. **Case Study** bleibt bei den Routen aus ADR 0001. Mobil Vollbild und modal, Aufziehen
   aus der Karte per `clip-path` und CSS-Variablen statt React `<ViewTransition>` (geteilte
   Namen greifen beim Intercept nicht, die Karte bleibt gemountet).
6. **Ladescreen** nur mobil, nur beim Erstaufruf von `/` von außen. Entscheidung im
   `<head>`-Skript (`shouldBoot`, serialisiert wie `phaseBootScript`), reine CSS-Animation
   von höchstens 1 s, kein Speicher (weder Cookie noch Web Storage), Markup immer
   server-gerendert und standardmäßig unsichtbar.
7. **Glas-Budget:** höchstens 3 gleichzeitig sichtbare Elemente mit `backdrop-filter`,
   mitscrollende Karten mit deckendem `--glass-card`, Tapete mobil ohne `filter: blur`.

## Begründung

- Doppeltes Rendern (eine Seite pro Shell) hätte doppelte IDs, zwei h1, doppelte
  Fenster-Registrierung und doppelte Bilder bedeutet. Rein clientseitige Auswahl der
  Startseite würde beim Hydrieren springen. CSS-Umordnung plus kleine Slots vermeidet beides.
- 1024 x 600 statt 960 bzw. 1024 x 700: iPad quer (1180 x 760) und Laptops mit 1366 x 768
  (ca. 630 px Viewport) sollen die Desktop-Oberfläche bekommen, iPad hoch (820) nicht.
- Natives `<dialog>` liefert Fokusfalle, inerten Hintergrund und Escape ohne eigene Logik.
- Ein Ladescreen ohne Speicher braucht nach § 25 TDDDG keine Einwilligung.

## Folgen

- Desktop-Elemente, die mobil nicht passen (Desktop-Icons, Fensterknöpfe, Menüleiste,
  Dock), bleiben im DOM und werden in der Mobil-Media-Query ausgeblendet.
- Der `SheetStack` der Zwischenlösung entfällt.
- E2E-Tests bekommen eigene Projekte für die Grenzfälle (Feinplanung, Abschnitt 10).

## Abweichungen vom Plan

- **Range-Syntax statt `max-width: 1023.98px`** (Task 1). Der Plan nennt
  `(max-width: 1023.98px), (max-height: 599.98px)`. Bei Browser-Zoom sind Viewports
  gebrochen (z.B. 1023,99 px), dann griffe keine der beiden Shells. Range-Syntax
  (`width < 1024px`) hat keine Lücke und läuft in allen Browsern aus Nexts
  Standard-Browserliste (Chrome 104, Safari 16.4, Firefox 63). Gleiches gilt für den
  Zweispalten-Schalter `(width >= 600px)`.
- **Kein Playwright-Projekt `mobile-webkit` in Task 1.** WebKit ist lokal nicht
  installiert; das Projekt kommt mit der Live-Suche (Task 6), wo das iOS-Verhalten zählt.
- **Wohin-Index ohne Dubletten** (Task 4). Finder-Einträge mit Case Study erscheinen nicht
  zusätzlich zum Hauptprojekt, sondern geben ihm ihre Stack-Begriffe als Schlagwörter; der
  eine Treffer öffnet die Case Study. Schlagwörter kommen außer aus `stack` und `keywords`
  auch aus `tags` und `windowMeta` (z.B. "Hardware", "fuelivo.de"). Finder-Einträge ohne
  eigene Seite oder Link bekommen die Aktion "im Ordner zeigen". Der Index hat damit 24
  statt ca. 40 Einträge.
- **Zweigabdeckung als Gate** (Task 4). `pnpm test` läuft mit `--coverage`
  (`@vitest/coverage-v8`), `vitest.config.ts` verlangt 100 % für `src/lib/search/match.ts`.
- **Menüleiste und Dock mobil gar nicht gerendert** (Task 5). Jede Shell rendert ihr
  eigenes Chrome; das Mobil-Chrome besteht nur noch aus Pille und "Wohin?". Menüleiste
  und Dock sind damit mobil nicht im DOM, statt per CSS ausgeblendet zu werden.
- **Programme aus "Wohin?" ohne `replaceState`** (Task 5). Papierkorb, Browser und
  Über ywOS sind bis zu den Sheets (Task 13) noch Fenster ohne History-Layer. Das Panel
  schließt sich deshalb erst (Zurück im Verlauf) und öffnet dann das Programm.
- **Bereichsnavigation der Fußzeile immer mobil sichtbar** (Task 5), nicht nur ohne
  JavaScript. Sie ist der Fallback ohne Skript (`<html data-js>` aus dem Head-Skript
  blendet sonst die Pille aus) und am Seitenende auch mit Skript nützlich.
- **Projektfarbe in `projects.ts`** (Task 5). `FeaturedProject.color` färbt die Zeile in
  "Wohin?" und später den Kartenreiter; Wohin-Einträge tragen dazu `color` und `detail`.
- **WebKit fand einen Fehler aus Task 3** (Task 6). Safari löst den Klick eines Taps erst
  aus, wenn der Ladescreen schon ausgeblendet ist; der überspringende Tap öffnete so die
  Pille darunter. `startBoot` verschluckt jetzt genau den einen Klick nach dem
  `pointerdown`, der den Screen überspringt.
- **Ladescreen-Tests lastunabhängig** (Task 6). Die Dauer zählt ab dem ersten Paint statt
  ab Navigationsstart (Netz und Server gehören nicht zum Screen), der Tap-Test prüft,
  dass die kurze Überspringen-Blende (`boot-skip`) ihn beendet, statt eine Zeitgrenze zu
  messen, und hält dafür die reguläre Blende an. Das Projekt `mobile-webkit` läuft mit
  einem Worker: Unter paralleler Last hinkt WebKit mit seinen Frames weit hinterher.
- **`scripts/check-env.sh` prüft die Playwright-Browser** (Task 6), Chromium und WebKit,
  und braucht dafür `node`.
- **Trefferzeilen zeigen die Art** (Task 6): "Bereich", "Case Study", "Finder, archiv",
  "Programm", "Seite", statt des Details der gruppierten Ansicht.
- **Hero 492 statt 600 ± 40 px hoch** (Task 7, 390 x 844). Ohne `min-height` und mit der
  heutigen, kürzeren Faktenzeile endet der Hero früher als geschätzt; das spart Budget.
  Der Name beginnt bei 92 px. Die Knöpfe "Arbeit ansehen" und "Kontakt" fallen mobil
  wie die Chips weg (Prototyp A hat keine), die Pille übernimmt.
- **Uhr-Chip als Mobil-Slot `HereChip`** (Task 7) mit fester Breite für die Uhrzeit;
  alle Tageszeit-Namen liegen in einer Grid-Zelle, CSS zeigt den zu `<html data-phase>`
  passenden. So verschiebt das Hydrieren nichts. Die Katze bleibt in der (mobil sonst
  leeren) Titelleiste des Willkommen-Fensters, die rechts neben dem Chip liegt.
- **Monitor und Desktop-Icons mobil bis Task 11 bzw. 13 ausgeblendet** (Task 7).
  Papierkorb und Browser sind bis dahin mobil nur über "Wohin?" erreichbar.
- **Arbeitskarten zeigen nur Plattform und Zeit** (Task 8), wie Prototyp A ("Web + iOS ·
  seit 2026"). Weitere Eckdaten (Commits, Varianten), das Live-Schild und der Stack
  wandern in die Case Study; nur so bleibt "Arbeit" mit Reiter, Bild 16:10, Name,
  Teaser und Fußzeile bei 1.798 px (Budget 1.800). Dafür auch engere Abstände als im
  Prototyp: 16 statt 40 px zwischen Karte und nächstem Reiter (der 30 px hohe Reiter
  trennt optisch mit), Projektname 28 statt 30 px.
- **Abschnitte ohne Fensterzahl** (Task 8): "4 Fenster" und "14 Projekte" neben den
  Überschriften fallen mobil weg, wie im Prototyp.
- **`Window` nimmt `style`** (Task 8), damit die Projektfarbe als `--dot` an den Reiter
  kommt. Der Case-Study-Link heißt jetzt "Projektname, Case Study" (sichtbar weiter
  "Case Study") und hat die Klasse `case-link`.
- **Desktop-Fehler bemerkt, nicht behoben** (Task 8): Nachts scheint der weiße Grund der
  `.shot`-Bilder durch ihren halbtransparenten Rand (heller Ring um das dunkle
  DevBlueprint-Bild). Mobil behebt `background-clip: padding-box` das; am Desktop bleibt
  es, weil der Desktop in diesen Tasks unverändert bleiben soll.
- **Ladescreen-Dauer aus den Animationen** (Task 9). Auch ab dem ersten Paint gemessen
  riss die Wanduhr unter paralleler Last die 1,2 s (Chromium, `phone-landscape`). Der
  Test liest jetzt das Ende aller Animationen des Screens aus deren eigenem Timing
  (höchstens 1 s, per Init-Skript beim Start jeder Animation festgehalten) und wartet nur
  noch darauf, dass `data-boot` verschwindet. Der Tap-Test hält die reguläre Blende per
  Init-Skript ab dem ersten Frame an, statt erst nach dem Laden: WebKit war sonst
  manchmal schon fertig, bevor der Tap ankam.
- **Case Study mit Reiter "Case Study"** (Task 9). Die Reiterzeile zeigt Projektpunkt und
  "Case Study" (die Meta des Fensters), nicht die Fenster-Meta der Karte ("fuelivo.de"),
  damit der Desktop unverändert bleibt. Titelleiste, Körper und Inhalt lösen sich per
  `display: contents` in eine Spalte auf; so steht mobil das Bild vor dem Namen, ohne
  zweites Markup. Auf der Direktseite scrollt der Reiter mit (kein eigener Scroller),
  nur im Fenster klebt er oben und bekommt erst nach 8 px Blur.
- **Nur die Case Study ist schon modal** (Task 9). `FloatingWindow` hat dafür `modal`;
  nur wo die Shell `modalWindows` hat, werden `#main`, Mobil-Chrome und Fußzeile `inert`
  und `<html class="has-modal">` sperrt den Scroll. Eine eigene Klasse statt `is-locked`,
  weil "Wohin?" `is-locked` erst 200 ms nach der Übergabe an die Case Study entfernt.
  Papierkorb, Browser und Über ywOS folgen mit den Sheets (Task 13).
- **"Nächstes Projekt" auf der Direktseite als normaler Link** (Task 9). Ein
  Client-Link würde das nächste Projekt als Fenster über der Direktseite abfangen
  (`@modal`); im Fenster ersetzt er per `replace` den Eintrag, Zurück führt zur Startseite.
- **Fokus zurück auf den Case-Study-Link der Karte**, wenn der Auslöser fehlt oder
  verborgen ist (Task 9): Safari fokussiert getippte Links nicht, und eine Zeile aus
  "Wohin?" ist nach dem Schließen unsichtbar (`returnFocusTo`).
- **Bereichsname nach dem Schließen** (Task 9). Die Pille und am Desktop die Menüleiste
  blieben nach dem Schließen einer Case Study auf "Arbeit / Fuelivo" stehen, bis man
  scrollte. `SpaceLabel` stößt beim Abbauen den Scroll-Spy an.
- **Finder-Kacheln als Mobil-Slot** (Task 10). Die Ordner-Knöpfe des Desktops sind Filter
  (`aria-pressed`, "Alle"), mobil braucht es Aufklapper (`aria-expanded`). Statt einem
  Knopf mit zwei Bedeutungen gibt es eine Kachelzeile `.f-tiles` (fertig, archiv,
  Browser); eine Ordnerkachel setzt zusätzlich den Desktop-Filter, damit beide Ansichten
  beim Drehen übereinstimmen. Zahlen kommen aus den Daten. Ohne Skript sind alle Listen
  offen.
- **Browser-Kachel öffnet `/2001` direkt als ganze Seite** (Task 10), wie für Task 13
  geplant; der Eintrag in "Wohin?" öffnet bis dahin weiter das Fenster.
- **Ganze Finder-Zeile ist der Link** (Task 10), mit Pfeil am Jahr; "live" bleibt ein
  eigenes Ziel. Ein "Wohin?"-Treffer im Finder klappt seinen Ordner auf
  (`yw:open-folder`, `src/lib/os/finder.ts`), bevor die Seite dorthin springt.
- **Über-mich-Text mobil gekürzt** (Task 11). Mobil zeigt `ReadMore` nur den ersten
  Absatz, höchstens 6 Zeilen, dahinter "Weiterlesen"; mit nur einem Absatz (heute der
  Platzhalter) gibt es keinen Knopf, ohne Skript und am Desktop steht alles da. Grund:
  Yanniks Text auf `docs/about-intro-contact-copy` hat fünf Absätze, voll wären das bei
  390 px rund 1.000 px. Mit seinem Text gemessen: 4.017 px (noch mit der Zusteller-Zeile).
- **Werdegang zweispaltig statt einzeilig** (Task 11). Datum links, Station rechts, das
  Detail fällt weg; bei 390 px brechen lange Stationen trotzdem um.
- **Monitor kompakt als `<details>`** (Task 11, `MonitorCompact`, Mobil-Slot in der
  Über-mich-Karte): eine Zeile mit Name, Demo-Hinweis, Sparkline und Last, aufgeklappt
  die Last je Sportart und das letzte Training. Ohne JavaScript, ohne tickende Kurve.
  `AboutSpace` bekommt dafür die Trainingsdaten.
- **Kontakt ohne Reiter** (Task 11). Der Fenstertitel (h2) wird mobil zur großen
  Überschrift auf der Tapete, der Fensterkörper zur Karte mit 52 px hohen Zeilen. Ab 600 px
  stehen Über mich und Kontakt nebeneinander.
- **Seitenlänge** (Task 11, `?zeit=12:00`, Finder eingeklappt, noch mit Platzhaltern; mit
  Yanniks Texten siehe unten): 3.846 px bei 390 x 844
  (Budget 4.200), 3.874 bei 360 x 640, 2.945 bei 820 x 1180 (Budget 3.600), 2.764 bei
  844 x 390. Je Abschnitt bei 390: Start 492, Arbeit 1.838 (mit 40 px Abstand oben),
  Dateien 241, Über mich und Kontakt 1.046, Fußzeile 229.
- **Heller Ring um dunkle Projektbilder behoben**, am Desktop wie mobil (nach Task 11,
  siehe Task 8): `.shot` hat `background-clip: padding-box`, `.shot-render` und `.shot-ph`
  setzen nur noch `background-color`, damit die Kurzschreibweise das nicht zurücksetzt.
- **Teaser auf den Arbeitskarten mobil zweizeilig** (Integration mit den Texten). Das
  Budget von 1.800 px für "Arbeit" nahm einen Teaser-Satz pro Karte an (Feinplanung,
  Frage 8). Yanniks Teaser haben zwei bis drei Sätze; voll gezeigt misst "Arbeit" bei
  390 x 844 2.116 px und die ganze Seite 4.277 px, über dem Seitenbudget von 4.200.
  Entscheidung: Mobil zeigt `.proj-teaser` per `line-clamp` zwei Zeilen mit Auslassung,
  am Desktop bleibt der volle Text. Gründe: Sein Text bleibt unverändert und vollständig
  im DOM (Screenreader lesen ihn ganz), die ganze Karte ist der Link zur Case Study, deren
  Kopf denselben Teaser in voller Länge zeigt (`.cs-teaser`), und die Karte bleibt ein
  Schaufenster statt Lesetext. Verworfen: ein höheres Budget (die Seite wächst mit jedem
  längeren Teaser weiter) und nur der erste Satz (verlangt eine Satzgrenze im Text, die
  Länge schwankt trotzdem). Gemessen: "Arbeit" 1.828 px (Test-Budget 1.850), Seite
  3.989 px bei 390 x 844, 3.994 bei 360 x 640, 3.017 bei 820 x 1180, 2.858 bei 844 x 390.
- **Zeitmaschine statt Browser 2001** (Feinplanung Abschnitt 6). Der Browser zeigt nicht
  mehr nur `/2001`, sondern alle bisherigen Homepages als Lesezeichen (Daten in
  `src/content/zeitmaschine.ts`). Fremde Seiten werden nie eingebettet: außer `/2001`
  (eigene Datei, nur im Desktop-Fenster gerahmt) zeigt jede Version statische
  Ganzseiten-Screenshots (AVIF, Desktop 1440 px bei 1x, Mobil 390 px bei 2x, per
  `<picture>` nach `SHELL_MEDIA`). Mobil ist sie die server-gerenderte Seite
  `/zeitmaschine` (erste Version) bzw. `/zeitmaschine/<id>` mit Zurück-Pille wie die
  Case Study; Versionswechsel ersetzen den Verlaufseintrag. "Wohin?" führt per `page`-Aktion
  dorthin, ebenso die Browser-Kachel im Finder (statt `/2001`, das erreichbar bleibt). Der
  Papierkorb öffnet seine Einträge am Desktop im Fenster, mobil auf der Seite.
- **Katze sitzt neben dem Reiter, nicht darauf** (Task 12). Über einem Reiter liegt mobil
  nur die Abschnittsüberschrift (8 px) oder die Karte davor (16 px), die 40 px hohe Katze
  würde sie verdecken. Sie sitzt deshalb auf der Oberkante der Karte direkt rechts neben
  dem Reiter, in der sonst leeren Reiterzeile. Startplatz ist eine 72 px breite Kante
  rechts neben dem Uhr-Chip, auf Höhe seiner Unterkante (per CSS-Anker an `.here`, ohne
  Anker-Unterstützung an der geschätzten Chip-Breite). Kontakt hat keinen Reiter und
  scheidet per `--perch: none` aus.
- **Sitzplatz als Platzhalter** (Task 12). Jede Fensterleiste hat einen Sitz: die Katze
  selbst oder ein leeres `.cat-seat` mit derselben Box. Ein Platz ist die Fläche (Leiste,
  mobil der Reiter) vereinigt mit dem Sitz; so prüft `pickPerch` genau, ob die ganze Katze
  sichtbar wäre, ohne Geometrie im Skript. `catPerchMinWidth` mobil 64 (Kante 72, Reiter
  ab 66 plus Sitz), Desktop-Band oben jetzt die Menüleiste (44) statt 70, weil der Sitz
  die Höhe der Katze schon enthält.
- **Sheets über den App-Zustand, nicht über `useHistoryLayer`** (Task 13). Papierkorb und
  "Über dieses System" öffnen von überall (Fußzeile, Wohin, später weitere), ihr Zustand
  liegt in `os-context` (`openApps`). `openApp` legt deshalb selbst den Verlaufseintrag an
  (`pushLayer`, mit `replace` aus Wohin), `closeApp` geht zurück, `popstate` schließt jede
  App, deren Eintrag verlassen wurde (`isLayerLeft`). Der Hook teilt sich diese Helfer.
  Ein Link aus dem Sheet (alte Seite im Papierkorb) ersetzt den Eintrag des Sheets
  (`closeApp(id, { release: true })` plus `router.replace`), Zurück führt zur Seite davor.
- **Sheets mit Scrim, Pille ausgeblendet** (Task 13). `FloatingWindow` mit `sheet` legt
  mobil einen Scrim darunter (Tippen schließt). Weil `.desk` ein eigener Stapelkontext ist,
  läge die Pille sonst auf dem Sheet; sie verschwindet wie bei der Case Study. Das
  Schließen spielt 240 ms (`leavingApps`), erst dann wird ausgehängt.
- **Papierkorb im Footer als Mobil-Slot** (Task 13). `TrashLauncher` steht im Footer über
  der Bereichsnavigation; die Seite misst damit 4.136 px bei 390 x 844. Die Fußzeile
  "ywOS 1.0 · personal runtime" ist auch am Desktop ein Knopf, der "Über dieses System"
  öffnet. Knöpfe, die eine App öffnen, fokussieren sich beim Tippen selbst (Safari tut es
  nicht), damit der Fokus nach dem Schließen zurückfindet.
- **Tapete mobil als Verläufe** (Task 14). Jeder Fleck ist ein `radial-gradient` seiner
  Farbe, um 1,45 vergrößert, weil der Blur von 64 px jeden Kreis um rund 128 px weicher
  ausdehnte; ohne Übergänge (unbewegt). Optisch kaum vom Blur zu unterscheiden.
- **Glas-Fallbacks für beide Shells** (Task 14). Ohne `backdrop-filter` und bei
  `prefers-reduced-transparency: reduce` werden `--glass` und `--glass-card` zu
  `--glass-strong`; bei weniger Transparenz fällt jeder `backdrop-filter` weg. Die
  Kontrastprüfung läuft mit `@axe-core/playwright` (neue Entwicklungsabhängigkeit) je
  Tageszeit, die Zeiten für Morgen- und Abenddämmerung rechnet der Test aus den
  Sonnenzeiten des Tages.
- **Demos als Seite `/demos/<id>`** (Feinschliff). Mobil führte der Finder auf die nackte
  Datei `/demos/zimmer/index.html` ohne Zurück-Pille. Jetzt rahmt die Next-Route
  `src/app/demos/[demo]` den statischen Build derselben Domain vollflächig per `iframe`
  (`frame-ancestors 'self'` erlaubt das), mit der Zurück-Pille der Case Study (auf
  `/#dateien`), Überschrift nur für Screenreader. Am Desktop ist dieselbe Route ein
  Fenster; ein Klick im Finder öffnet dort weiter das Demo-Fenster. Finder-Link und
  "Wohin?" (Aktion `page`) zeigen auf die Route.
- **Versionswahl der Zeitmaschine bricht mobil um** (Feinschliff). Seitlich gescrollt
  schnitt die Kante das dritte Label mitten im Wort ab ("2026 · Portfolio (A"), die
  Ausblendung half nicht. Bei sechs Versionen ist Umbrechen in Zeilen klarer als Scrollen:
  jedes Label steht ganz da.
- **Reiter und Karte als eine Form** (Task 16). Unter den Reitern von Arbeit, Finder und
  Über mich lief die Oberkante der Karte (Rand und Innenkante) durch den
  halbtransparenten Reiter, mobil als dünner heller Strich. Die Karte hat oben jetzt einen
  transparenten Rand, ihr `::after` zeichnet Rand und Innenkante erst ab dem rechten Ende
  des Reiters (CSS-Anker `--tab`) bis in die Ecke, deren obere Bogenhälfte es trägt. Der
  Reiter endet auf dem transparenten Rand statt darüber, sonst läge dort eine doppelte
  Glasschicht. In allen vier Tageszeiten pixelweise geprüft.
- **Aufräumen** (Task 16). Tote Klassen der Zwischenlösung (`.ph-l`, `.t-act`,
  `.t-ico-live`) und veraltete Kommentare (Homescreen, Kartenstapel) entfernt;
  ADR 0002 verweist auf diese ADR, die Liste offener Punkte führt nur noch die offenen
  Mobil-Punkte.
- **Uhr-Chip öffnet das Sheet "Tageszeit"** (nach dem Plan, mit Yanniks Zustimmung). Der
  Glas-Chip "Köln 12:10 · Tag" ist jetzt ein Knopf und öffnet ein Sheet wie Papierkorb und
  Über ywOS (modal, History-Layer, X, Scrim, Escape und Zurück schließen) mit
  Sonnenzeiten, Regler und dem Schalter "Tageszeit: Köln · Hell · Dunkel", dem Inhalt des
  Uhr-Popovers der Menüleiste (`TimeControls`). Der Chip behält seine 36 px, damit die
  Katze daneben bleibt, wo sie ist; seine Trefferfläche reicht per `::after` je 4 px
  darüber und darunter (44 px), nicht seitlich zu ihr. Zusammenspiel mit `?zeit=` im
  README.
- **"Benutzer wechseln" als Programm in "Wohin?"** (ADR 0007). Mobil gibt es kein
  Systemmenü; der Anmeldebildschirm steht deshalb unter "Programme" neben Papierkorb und
  Über ywOS, öffnet wie deren Sheets mit History-Layer (Zurück schließt ihn), ist aber
  kein Sheet, sondern derselbe Vollbild-Dialog wie am Desktop. Die Rollen ordnen mobil
  dieselben Abschnitte um, weil es dasselbe DOM ist.
- **"Bedienungshilfen" in der Fußzeile von "Wohin?"** (ADR 0008). Aus demselben Grund in
  "Wohin?", aber nicht unter "Programme": eine Einstellung, kein Ziel, und eine weitere
  Zeile hätte das Panel auf 390 x 844 zum Scrollen gebracht. Ein leiser Knopf rechts neben
  Impressum und Datenschutz; die Suche findet es als Programm (eigenes Symbol, eine Figur
  mit offenen Armen). Öffnet ein Sheet wie Über ywOS, mit History-Layer.
- **Seitenbudget 4.300 statt 4.200 px bei 390 x 844** (mit Yanniks Zustimmung). Der
  Live-Chip der Werkbank kommt mobil mit in den Start-Bereich und macht die Seite 52 px
  länger. Mit den Schriften von CI (Linux) misst sie damit ca. 4.235 px, lokal am Mac
  4.191 px. Der Chip ist der mobile Einstieg in die Werkbank; das Budget steigt, der
  Start-Bereich bleibt, wie er ist. 820 x 1180 bleibt bei 3.600 px.
- **Studium und IW als Chips im Hero** (HOME-32, Frage 4 neu beantwortet). Unter dem Namen
  steht jetzt Yanniks Positionierungszeile statt der Faktenzeile; Studium und Werkstudentenjob
  zeigt der Desktop schon als Chips. Damit sie mobil nicht aus dem Hero fallen, kommen die
  Chips "B.Sc. ..." und "IW seit ..." neben dem Werkbank-Chip mit, im selben Glas und
  36 px hoch. "Köln" bleibt mobil weg (`desktopOnly`), das sagt der Uhr-Chip über dem Namen.
  Die einzeilige Positionierung ist kürzer als die Faktenzeile, die Seite bleibt bei
  390 x 844 mit ca. 4.183 px (Mac) etwa so lang wie vorher (4.191 px).
- **Seitenbudget 4.700 px bei 390 x 844 und 3.700 px bei 820 x 1180, "Arbeit" 2.300 px**
  (HOME-31, Yannik entscheidet beim Merge). Die Case Study zur Werkstudentenarbeit am IW
  ist die fünfte Karte auf "Arbeit", wie jede Case Study. Eine Karte misst bei 390 x 844
  ca. 450 px. Gemessen mit den Hero-Chips (HOME-32) lokal am Mac: "Arbeit" 2.275 px, die
  Seite 4.630 px, bei 820 x 1180 3.611 px. Die Karten bleiben, wie sie sind; das Budget
  wächst mit der Zahl der Case Studies. "Wohin?" zeigt alle fünf Projekte ohne Scrollen,
  dafür sind die Zeilen 46 statt 48 px hoch.
- **Versionswahl der Zeitmaschine mit 12 px Zeilenabstand** (HOME-130, Entscheidung
  Yannik 01.12.2026). Die 36 px hohen Versions-Chips antworten per `TouchArea` auf 44 px;
  mit 4 px zwischen den Zeilen hätten sich die Trefferflächen überlappt, mit 12 px nicht.
- **Zeitmaschine-Seite mobil ohne Schließen-Knopf** (HOME-131, Entscheidung Yannik
  01.12.2026). Wie bei Case Study und Demo-Seite schließt die Zurück-Pille die Seite; der
  24 x 24 px kleine rote Knopf in der Fensterleiste entfällt mobil.
- **Impressum und Datenschutz am Ende jedes mobilen Overlays** (HOME-144, Entscheidung
  Yannik 01.12.2026). Unter einem modalen Fenster (Case Study, Papierkorb und die übrigen
  Sheets) ist der Fuß inert. Die kleine Zeile "Impressum · Datenschutz" (`LegalLine`, im
  Stil der Fußlinks) steht deshalb am Ende jedes modalen `FloatingWindow`. Aus einem
  Sheet ersetzt der Link dessen Verlaufseintrag wie ein Eintrag im Papierkorb.
- **Rechtszeile unter dem Demo-Rahmen** (HOME-142, Entscheidung Yannik 01.12.2026).
  `/demos/<id>` blendet mobil den Fuß aus; dieselbe `LegalLine` steht unter dem Rahmen,
  die Zurück-Pille liegt knapp darüber auf dem Rahmen.
