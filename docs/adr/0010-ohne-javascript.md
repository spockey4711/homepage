# 0010 Ohne JavaScript: Was nicht geht, weicht oder wird ein Link

Status: angenommen, 2026-12-01

## Kontext

ywOS ist serverseitig gerendert, aller Inhalt ist ohne JavaScript lesbar (Kriterium B2 in
`docs/QUALITAET.md`). Viele Bedienelemente des OS leben aber nur im Browser: Menüleiste,
Uhr, Fenster einklappen, Katze, Werkbank, Explosionsansicht, Ordnerfilter. Ohne Skript
standen sie trotzdem da und taten nichts. Die Trainingszahlen kommen als Suspense-Loch
(ADR 0006); React setzt den gestreamten Inhalt mit einem Inline-Skript an seinen Platz,
ohne Skript blieben Menüleiste und Systemmonitor für immer bei "--" (HOME-149). PR #59
hat für Papierkorb und Zeitmaschine den ersten Schritt gemacht, die übrigen Elemente
waren offen (HOME-150).

## Entscheidung

**Regel:** Was ohne JavaScript nicht funktioniert, wird ohne JavaScript ausgeblendet. Gibt
es eine gleichwertige Seite, wird es stattdessen ein Link dorthin. Kein sichtbares
Bedienelement ohne Wirkung, kein Platzhalter, der nie gefüllt wird. Neue Bedienelemente
folgen der Regel von Anfang an.

**Mechanismus:** Das Boot-Skript im `<head>` (`src/lib/boot/boot-script.ts`) setzt als
Erstes `<html data-js>`, vor dem ersten Paint; auf Fehlerseiten, deren `<head>`-Skripte
nicht laufen, holt `HeadScriptFallback` das in einem Layout-Effekt vor dem ersten Paint
nach. Das CSS blendet mit
`html:not([data-js]) ...` aus. Mit JavaScript greift keine dieser Regeln je, es gibt also
keinen Layout Shift; ohne JavaScript ist der Zustand ab dem ersten Paint fest. Ein Link
als Ersatz steht in `<noscript>` neben dem Element, das weicht (Zeitmaschine in
`DesktopIcons`). Die Regeln stehen gesammelt in `src/styles/base.css`; was nur eine Shell
betrifft, in deren `shell.css`.

**Geltungsbereich:** jede Seite, Desktop und Mobil. Ohne JavaScript weichen:

- Trainingskästen (HOME-149): "Last" in der Menüleiste, das Fenster Systemmonitor, mobil
  der kompakte Monitor in "Über mich".
- Bedienelemente ohne Wirkung (HOME-150): die ganze Menüleiste (Systemmenü, "Last", Uhr;
  die Anzeige des Bereichs folgt nur per Skript dem Scrollen), mobil der Uhr-Chip im
  Hero, der Knopf zum Einklappen jedes Fensters, die Katze, der Werkbank-Chip,
  "Explosionsansicht" beim micro-pad, die Ordnerfilter im Finder (ohne Skript zeigt er
  alle Ordner, jeden unter seinem Namen, mobil wieder mit Ordnerüberschrift, HOME-121),
  die Layer-Reiter der micro-pad-Belegung (es bleibt der erste Layer), "Über dieses
  System" im Footer samt Trenner und auf der 404-Seite der Knopf der Katze (die Zeichnung
  bleibt als Null stehen, der Knopf liegt darüber statt um sie herum).
- Schon vorher (PR #59 und früher): App-Starter auf dem Desktop (Zeitmaschine wird ein
  Link auf `/zeitmaschine`), Papierkorb, mobil die Pille (die Footer-Links übernehmen),
  "Weiterlesen" (aller Text ist offen) und die Ordnerkacheln (alle Listen sind offen).

**Verhältnis zu ADR 0006:** ADR 0006 bleibt gültig, die Trainingszahlen sind weiter
Laufzeit-Löcher mit Platzhalter in denselben Boxen. Der Platzhalter ist nur noch der
Zustand, den ein Besucher mit JavaScript kurz während des Streamens sieht; ohne
JavaScript gibt es die Kästen nicht. Der Nachtrag "Ohne JavaScript bleibt der
Platzhalter" in ADR 0006 ist damit erledigt.

## Entscheidungen von Yannik

- **HOME-149, 01.12.2026, Option A:** Ohne JavaScript die Trainingskästen ganz ausblenden
  statt "--". Verworfen: den Platzhalter als bewusste Grenze stehen lassen; die
  versteckten Segmente von React per `@media (scripting: none)` einblenden (hängt an
  Reacts internen IDs); ein Link vom Platzhalter auf eine eigene Trainingsseite (gibt es
  nicht, bräuchte Text).
- **HOME-150, 01.12.2026, Option A:** Alle Bedienelemente, die ohne JavaScript nichts tun,
  werden ohne JavaScript ausgeblendet, wie Papierkorb und Zeitmaschine in PR #59.

## Verworfene Wege

- **`@media (scripting: none)` statt `data-js`.** Trifft nur Browser, in denen Skripte
  ganz aus sind, nicht ein blockiertes oder fehlgeschlagenes Skript. `data-js` sagt, dass
  das Boot-Skript wirklich lief, und ist schon der Mechanismus der Mobil-Shell.
- **`<noscript><style>`.** Zweiter Ort für dieselben Regeln, getrennt vom CSS der
  Komponenten; das Attribut reicht.
- **Elemente als Text statt ausblenden** (etwa die Uhr als "Köln"). Sähe aus wie ein
  Bedienelement, das nicht reagiert, und bräuchte für jedes Element eigenen Text.

## Test

`tests/e2e/desktop-no-js.spec.ts` und `tests/e2e/mobile-no-js.spec.ts`: Ohne JavaScript
steht auf keiner Seite (`/` und alle aus `tests/support/pages.ts`) ein sichtbarer Knopf,
Reiter oder Link ohne Ziel (`deadControls` in `tests/support/no-js.ts`); die
Trainingskästen fehlen ohne und stehen mit JavaScript, dann mit Zahlen. Die
Ordnerüberschriften mobil ohne JavaScript prüft `tests/e2e/mobile-files.spec.ts`.
