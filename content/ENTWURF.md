# Entwurfstexte, noch nicht abgestimmt

Diese Texte hat ein Agent am 01.12.2026 auf Yanniks Wunsch geschrieben, damit auf der Seite
keine Platzhalter mehr stehen. Sie lehnen sich an Yanniks übrige Texte an und nutzen nur
Fakten, die im Repo oder im jeweiligen Quellprojekt stehen. Sie warten auf seine Abnahme
(Plane HOME-153).

Abnehmen: Text an der angegebenen Stelle umschreiben oder so lassen, dann den Eintrag hier
löschen. Ist die Liste leer, kommt die Datei weg. Diese Datei erscheint nicht auf der Seite.

Status: "nicht abgestimmt" gilt für alle Einträge. "inhaltlich prüfen" heißt: Der Text
enthält eine Einschätzung oder Erfahrung, die nur Yannik bestätigen kann.

## Learnings, Patentdaten am IW

- Datei: `content/projekte/iw-patentdaten.mdx`, Zeile 57
- Wo: `/projekte/iw-patentdaten` und das Case-Study-Fenster, Abschnitt "Learnings"
- Vorher: `[Learnings, Yannik]`
- Jetzt: Gelernt habe ich, dass die meiste Arbeit vor dem eigentlichen Abgleich passiert.
  Erst wenn die Daten sauber aufbereitet sind, kann das Programm sie überhaupt zuordnen. Und
  ich würde nichts automatisch übernehmen, was nicht eindeutig ist. Lieber landet ein Fall
  mehr in der manuellen Prüfung als einer falsch im Ergebnis.
- Quellen: die Abschnitte "Datenqualität" und "Fehlerbehandlung" derselben Case Study; Ton
  und Aufbau nach den Learnings von Fuelivo, Hockey-Videoanalyse und DevBlueprint
- Status: nicht abgestimmt, inhaltlich prüfen (ob das wirklich deine wichtigste Erkenntnis
  ist, steht nirgends)

## Zimmer-Demo, Bildunterschriften

Die vier Texte unter den Design-Knöpfen der 3D-Ansicht. Sie stehen nur im gebauten Bundle;
das Quellprojekt `zimmer-3d` (`src/showcase/presets.ts`) hat noch die Platzhalter, siehe
HOME-152. Die Texte folgen den Entwürfen in den Kommentaren dort und den Beschreibungen der
Varianten in `src/variants/`.

- Datei: `public/demos/zimmer/assets/mount-ATBDPGXT.js` (eine Zeile, Array `B_`)
- Wo: `/demos/zimmer` (Seite auf dem Handy, Fenster am Desktop), `/demos/zimmer/index.html`

| Knopf | Vorher | Jetzt | Quelle | Status |
|---|---|---|---|---|
| Ist-Zustand | `[Text Ist-Zustand]` | So sieht das Zimmer heute aus, noch ohne Bilder an der Wand. | Entwurf in `presets.ts`, "noch keine Bilder" in `variants/ist-zustand.ts` | nicht abgestimmt |
| Serie | `[Text Serie]` | Sechs Sportmotive in Walnussrahmen als Raster gegenüber dem Bett, und jedes Alltagsding hat seinen Platz. | Entwurf in `presets.ts`, Variante "Zahlenblätter, Walnuss" in `variants/serie-raster.ts` | nicht abgestimmt |
| Wandfarbe | `[Text Wandfarbe]` | Einmal streichen: ein Sockel in Moosgrün, 1,10 m hoch, rund um den Raum. | Entwurf in `presets.ts`, `variants/moos-sockel.ts` | nicht abgestimmt |
| Schreibtisch links | `[Text Schreibtisch links]` | Dieselbe Serie, nur steht der Schreibtisch hier an der Bettwand. | Entwurf in `presets.ts`, Kommentar zu `serieBettwand` dort | nicht abgestimmt |

## Überschrift der 404-Seite

- Datei: `src/components/not-found/CatCorrection.tsx`, Zeile 268
- Wo: jede Adresse, die es nicht gibt, z. B. `/gibt-es-nicht`. Nur für Screenreader
  sichtbar, solange die Katze die Adresse liest, und ohne JavaScript. Danach ersetzt die
  Antwort der Katze die Überschrift wie bisher.
- Vorher: keine Überschrift (HOME-132)
- Jetzt: Unter dieser Adresse liegt nichts.
- Quellen: die Antworttexte der Katze in derselben Datei ("Unter ... liegt nichts.")
- Status: nicht abgestimmt

## 2001-Seite, Bild zur Hockey-Videoanalyse

- Datei: `public/2001/index.html`, Zeilen 130 bis 132
- Wo: `/2001`, Abschnitt "Ausgewählte Arbeit", zweites Projekt
- Vorher: Bildbeschreibung "Platzhalter: Bild der Hockey-Videoanalyse folgt", Schild "Bild
  folgt" mitten auf dem Feld, Unterschrift "Abb. 2 · Platzhalter"
- Jetzt: Bildbeschreibung "Skizze eines Hockeyfelds", kein Schild, Unterschrift "Abb. 2 ·
  Hockeyfeld, Skizze"
- Quellen: die Zeichnung selbst (ein Hockeyfeld in CSS)
- Status: nicht abgestimmt
