# 0002 Shells pro Formfaktor: Desktop und Mobil getrennt

Status: angenommen, 2026-11-28

## Kontext

Desktop ist das eigentliche OS (überlappende, ziehbare Fenster, Dock unten, Menüleiste).
Mobil plant Yannik separat neu (andere Anordnung, eventuell anderes Dock). Der Prototyp
löste beides mit einem Stylesheet und Media Queries quer durch alle Regeln. Die neue
Mobil-Shell soll später eingesetzt werden können, ohne den Desktop anzufassen.

## Entscheidung

Zwei Ebenen:

1. **Gemeinsam** (kennt keine Shell): Inhalte und Daten (`content/`, `src/content/`,
   `src/config/`), OS-Zustand in `OsProvider` (Tageszeit, Katze, Fensterzustand, offene Apps),
   Content- und Fenster-Komponenten (`src/components/`), Grundoptik (`src/styles/`).
2. **Shell** (austauschbar, `src/shells/<id>/`): erfüllt `ShellDefinition` aus
   `src/shells/types.ts`:
   - `media`: Media Query, unter der die Shell aktiv ist (`src/shells/config.ts`).
   - `capabilities`: was Fenster dürfen (`dragWindows`, `stacking`). Fenster fragen das über
     `useShellCapabilities()` ab, statt selbst Media Queries zu prüfen.
   - `Chrome`: das feste Drumherum (heute Menüleiste + Dock). Wird für jede Shell
     server-gerendert, CSS blendet die inaktive aus. Kein Layout-Sprung, kein Flackern,
     `display: none` nimmt die inaktive Kopie aus dem Accessibility-Baum.
   - `Behaviors`: Client-Verhalten, das nur in der aktiven Shell läuft (Desktop: Tapete folgt
     der Maus; Mobil: Kartenstapel klebt oben).
   - `shell.css`: Anordnung der gemeinsamen Desktops für diesen Formfaktor, komplett in der
     Media Query der Shell gekapselt.

`src/shells/index.tsx` listet die Shells und rendert sie (`ShellChrome`).
`ActiveShellProvider` ermittelt die aktive Shell per `matchMedia` (auf dem Server `null`,
also keine Shell-spezifische Logik vor der Hydration).

## Neue Mobil-Shell einsetzen

1. `src/shells/mobile/` ersetzen: eigenes `Chrome` (z.B. anderes Dock aus `dockItems` in
   `src/config/navigation.ts`), eigene `Behaviors`, eigene `shell.css`.
2. Braucht sie andere Fenster-Fähigkeiten, `SHELL_CAPABILITIES.mobile` anpassen.
3. Desktop-Dateien bleiben unberührt. Wenn die neue Shell eine andere Seitenstruktur braucht
   als die gemeinsamen Desktops, ist das die Stelle für eine eigene Startseiten-Komponente
   pro Shell; heute nicht nötig.

## Folgen

- Menüleiste und Dock stehen zweimal im HTML (einmal je Shell). Das kostet wenige hundert Bytes
  und vermeidet einen Layout-Sprung, den eine rein clientseitige Auswahl hätte.
- IDs in der Chrome werden mit `useId` erzeugt, damit die zwei Kopien nicht kollidieren.
- E2E-Tests sprechen die sichtbare Kopie über `[data-shell="<id>"]` an.
