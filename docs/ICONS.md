# Icon-Familie und Badges

Eine Familie für ywOS und Life OS (YAN-151). Jedes Zeichen ist in den Ton gedrückt: eine
runde Wulst (Coil) und höchstens eine gefüllte Masse (Pebble), auf die das Auge zuerst
fällt. Auf einer Clay-Kachel nimmt das Zeichen den tiefen Ton derselben Tonfarbe an, mit
einer hellen Lippe unten rechts, wo das Licht von oben links die Rille trifft.

Quellen: `assets/glyphs/ywos/*.svg` (die Homepage) und `assets/glyphs/lifeos/*.svg`
(Übergabe an Life OS, siehe `assets/glyphs/lifeos/README.md`).

## Raster und Bau

- **Raster:** 24 Einheiten, Zeichen samt Strich im Bereich 2 bis 22.
- **Keylines:** Kreis r 8,5; Quadrat 17 x 17 (Radius 3); Hochformat 14 x 18; Querformat
  17 x 13. Optische Mitte leicht über der geometrischen.
- **Coil:** Strich 2,25, runde Enden, runde Ecken, nie gefüllt. Ecken in Konturen mit
  Radius 1,5 bis 3,75. Ein Punkt ist eine Coil der Länge null (`h0`).
- **Pebble:** gefüllt, mit 1 Einheit Umriss in derselben Farbe, der jede Ecke weich macht.
  Höchstens eine Masse pro Zeichen; gleiche Dinge (Fußspuren, Tasten, Knoten) teilen sich
  die Pebble-Ebene. Löcher nur per even-odd (Schlüsselloch). Reine Zeichen (Plus, Haken,
  Pfeil) haben keine Pebble.
- **Abstände:** getrennte Teile mindestens 1,25 auseinander. Was sich berühren soll,
  verschmilzt ganz (Tür im Boden, Lasche am Ordner), nie mit Haarfuge.
- **Datei:** ein `<svg>` mit `<title>` und höchstens zwei Pfaden, erst `class="coil"`,
  dann `class="pebble"`. Keine Transformationen, keine anderen Elemente: SwiftUI zeichnet
  jeden Pfad 1:1 nach. `tests/unit/glyphs.test.ts` prüft das für jede Datei.
- **Namen:** kleingeschrieben, ohne Bindestrich. ywOS deutsch (`dateien`), Life OS
  englisch wie dort im Code (`today`); Gewohnheiten höchstens 8 Zeichen
  (`Habit.symbol`).

## Größen

| Ort                            | Kachel     | Zeichen   |
| ------------------------------ | ---------- | --------- |
| Desktop-Icon                   | 60         | 30        |
| Dock (Desktop-Shell)           | 50         | 25        |
| Dock (schmal), Life-OS-Dock    | 40         | 22        |
| "Wohin?"-Zeile                 | 36         | 20        |
| Papierkorb-Datei               | 34         | 19        |
| Login-Avatar (rund)            | 84 bzw. 64 | 50 %      |
| Ohne Kachel (Suchfeld, Listen) |            | 16 bis 24 |

Ab 50 px ist das Zeichen halb so groß wie die Kachel, darunter etwas größer (55 bis
60 %), damit es lesbar bleibt. Unter 16 px gibt es keine Zeichen.

## Darstellung

- **Gedrückt** (auf Clay): `color: var(--d)`, also `--clay-<farbe>-deep`, dazu die Lippe
  `drop-shadow(0.7px 0.8px 0 color-mix(in oklab, var(--c) 30%, var(--clay-hi)))`. Kachel
  und Ton setzt `clayStyle()` (`src/lib/os/clay.ts`) zusammen.
- **Flach** (Glas, Text, Suchfeld): `currentColor`, also `--ink` oder `--ink-2`.
- **Erzwungene Farben:** `CanvasText`, ohne Lippe.

**Tageszeiten:** Clay ist Material. Kacheln, tiefe Töne und Badges bleiben in allen vier
Phasen gleich; flache Zeichen folgen `--ink` (nachts hell). Der Ring eines Badges nimmt
die Farbe des Grundes (`--badge-ring`, das Glas der Phase).

**Tiefe Töne** (`tokens.css`): `oklch(38% C h)` mit dem Farbton der Tonfarbe und etwas
weniger Chroma. Jeder hat mindestens 4,5:1 gegen seine Tonfarbe, wie Text (Test).

| Ton    | Tief                   | sRGB      |
| ------ | ---------------------- | --------- |
| coral  | `oklch(38% 0.117 40)`  | `#732502` |
| yellow | `oklch(38% 0.078 92)`  | `#514000` |
| mint   | `oklch(38% 0.081 165)` | `#005037` |
| blue   | `oklch(38% 0.072 255)` | `#264368` |
| rose   | `oklch(38% 0.081 10)`  | `#662e38` |
| sand   | `oklch(38% 0.045 75)`  | `#513f26` |
| lilac  | `oklch(38% 0.072 305)` | `#4b3861` |

## Badges

Ein Badge ist eine kleine Clay-Perle mit gedrückter Schrift, überall gleich.

- **Zähler:** Koralle, Zahl im tiefen Koralle (Instrument Sans 700, 11 px, tabellarisch),
  20 px hoch (18 px im Dock), oben rechts um ein Drittel über die Kachelkante, Ring 2 px in
  der Farbe des Grundes. Der Ring trennt die Perle auch von einer Koralle-Kachel. Klasse
  `.badge`; das Dock zählt Fenster ab 2.
- **Status "fertig":** Minze-Perle mit Haken im tiefen Minze (Werkbank).
- **Etikett "jetzt":** Koralle-Perle als Pille, Text im tiefen Koralle (Werkbank).
- **Farbe ist Bedeutung:** Koralle heißt Anzahl, jetzt, hierher schauen. Minze heißt
  erledigt. Keine dunklen Badges, kein Rot.

## Objekte

Die Werkbank zeigt die Dinge eines Projekts von oben, größer (52 bis 68 px) und auf 64
Einheiten. Sie sind Szene, nicht Zeichen, und folgen dem Material: Körper als Masse in
Tonfarben, Details mit runden Enden, Status als Badges.

## Neues Zeichen

1. SVG nach dem Muster der anderen in `assets/glyphs/ywos/<name>.svg` legen.
2. `node scripts/glyphs.mts` schreibt `src/components/os/glyphs.generated.ts` neu.
3. `pnpm test`: `glyphs.test.ts` prüft die Regeln und ob das Modul aktuell ist.
