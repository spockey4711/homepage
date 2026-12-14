# Life OS: Zeichen der Familie

Übergabe aus YAN-151 an Life OS (Web und iPhone). Die Homepage rendert diese Dateien nicht,
der Test prüft nur, dass jede den Regeln aus `docs/ICONS.md` folgt. Zeichen, die beide
Apps brauchen (`suche`, `trash`, `benutzer`), liegen in `../ywos/` und gelten genauso.

## Was wohin

| Ort in Life OS                 | Heute               | Zeichen      | Kachel |
| ------------------------------ | ------------------- | ------------ | ------ |
| Dock: Heute                    | `sun`               | `today`      | coral  |
| Dock: Aufgaben                 | `tasks`             | `tasks`      | rose   |
| Dock: Arbeitsraum              | `desk`              | `workspace`  | yellow |
| Dock: Richtung                 | `compass`           | `direction`  | mint   |
| Dock: Pläne                    | `check`             | `plans`      | blue   |
| Dock: Woche                    | `clock`             | `week`       | sand   |
| Dock: Wissen                   | `book`              | `knowledge`  | lilac  |
| Projekte (Liste, iOS-Tab)      | `square.stack.3d.up`| `projects`   | lilac  |
| Gewohnheiten                   | (keins)             | `habits`     | mint   |
| Fokus-Block                    | `star.fill`         | `focus`      | coral  |
| Bildschirmzeit                 | (keins)             | `screentime` | blue   |
| Einstellungen                  | (keins)             | `settings`   | sand   |
| Schnell erfassen               | `plus`              | `add`        | coral  |
| Erledigt                       | `checkmark.circle`  | `check`      | Badge  |
| Schließen, Löschen abbrechen   | `xmark.circle.fill` | `close`      | flach  |
| Priorität                      | `flag`              | `flag`       | flach  |
| Notiz                          | `text.alignleft`    | `note`       | flach  |
| Weiter, Aufklappen             | `chevron.*`         | `chevron`    | flach  |
| Offline                        | `icloud.slash`      | `offline`    | flach  |
| Suchen                         | `magnifyingglass`   | `../ywos/suche` | flach |
| Papierkorb                     | `trash`             | `../ywos/trash` | flach |

`chevron` zeigt nach rechts; für andere Richtungen drehen (das einzige Zeichen, das
gedreht werden darf).

**Gewohnheiten:** statt eines Emojis die ID des Zeichens in `Habit.symbol` speichern
(höchstens 8 Zeichen, passt in das bestehende Feld). Auswahl: `water`, `read`, `run`,
`walk`, `bike`, `strength`, `yoga`, `meditate`, `vitamin`, `fruit`, `tea`, `cook`,
`sleep`, `wake`, `write`, `language`, `music`, `outside`, `nophone`. Alte Emoji-Werte
beim Rendern auf `habits` zurückfallen lassen, bis sie umgestellt sind.

## Web (Django-Templates)

`templates/icon.html` durch ein Include ersetzen, das die zwei Pfade aus der SVG-Datei
setzt: Coil mit `fill="none" stroke="currentColor" stroke-width="2.25"
stroke-linecap="round" stroke-linejoin="round"`, Pebble mit `fill="currentColor"
stroke="currentColor" stroke-width="1" stroke-linejoin="round"` (und
`fill-rule="evenodd"`, wo die Datei es setzt). Auf der Kachel: `color` ist der tiefe Ton
der Tonfarbe, dazu die Lippe als `filter: drop-shadow(...)` wie in
`src/styles/base.css` der Homepage (`.ico .glyph`). Das Dock-Badge wird die
Koralle-Perle aus `docs/ICONS.md` statt des dunklen Badges.

## iPhone (SwiftUI)

`LOSIcon` durch eine Familie aus SVG-Pfaden ersetzen, nicht nachzeichnen:

1. Ein Build-Skript (oder einmal von Hand) liest jede Datei und schreibt pro Zeichen die
   beiden `d`-Strings in ein Swift-Enum `LOSGlyph: String` (`case today`, ...). Gleiche
   Regeln wie `src/lib/glyphs/source.ts`: genau ein `viewBox="0 0 24 24"`, höchstens zwei
   Pfade, keine Transformationen.
2. Ein kleiner Parser macht aus dem `d`-String einen `Path` (M, L, H, V, C, S, Q, A, Z,
   absolut und relativ; Bögen über die SVG-Endpunkt-Umrechnung in Kurven).
3. `GlyphView(glyph:size:)` skaliert mit `size / 24` und zeichnet:
   - Coil: `.stroke(style: StrokeStyle(lineWidth: 2.25 * s, lineCap: .round,
     lineJoin: .round))`
   - Pebble: `.fill(style: FillStyle(eoFill: glyph.evenodd))` und darüber
     `.stroke(lineWidth: 1 * s, lineJoin: .round)` in derselben Farbe.
4. Auf `ClayTile`: Farbe `Clay.deep`, Lippe als
   `.shadow(color: lip, radius: 0, x: 0.7, y: 0.8)` mit
   `lip = Clay.color` 30 % gemischt mit `clayHi`.

Tiefe Töne für `Clay.deep` (sRGB, aus `oklch(38% C h)`):

| Ton    | sRGB      | SwiftUI                         |
| ------ | --------- | ------------------------------- |
| coral  | `#732502` | `Color(red: 0.451, green: 0.145, blue: 0.009)` |
| yellow | `#514000` | `Color(red: 0.319, green: 0.253, blue: 0.000)` |
| mint   | `#005037` | `Color(red: 0.000, green: 0.312, blue: 0.217)` |
| blue   | `#264368` | `Color(red: 0.151, green: 0.264, blue: 0.408)` |
| rose   | `#662e38` | `Color(red: 0.399, green: 0.180, blue: 0.221)` |
| sand   | `#513f26` | `Color(red: 0.316, green: 0.247, blue: 0.151)` |
| lilac  | `#4b3861` | `Color(red: 0.295, green: 0.219, blue: 0.380)` |

Größen auf iOS: Dock und Tab-Leiste 22 auf 40, Listenzeilen 20 auf 36, Widget 24 bis 28
flach, Siri und Kurzbefehle nehmen das Zeichen flach in `currentColor`.
