# ywOS mobil: Planung

Stand 2026-11-28. Status: **Richtung entschieden (28.11.): Konzept A "Oberfläche"** (Prototyp nicht im Repo), ergänzt um zwei Ideen aus C. Feinplanung: `docs/MOBIL-FEINPLANUNG.md`.

Die Desktop-Version wird gerade auf `feat/nextjs-app` umgesetzt. Mobil bekommt dort nur ein funktionierendes Minimum; die Architektur trennt Desktop- und Mobil-Shell, damit die hier geplante Mobil-Version später ohne Umbau eingesetzt werden kann.

## 1. Was am Prototyp mobil nicht funktioniert

Grundlage: die Mobil-Vorschau des Prototyps `yw-os` bei 390 px (nicht im Repo).

- Die Seite ist ca. 7.800 px lang: Desktop-Inhalte werden einfach untereinander gestapelt.
- Fenster-Chrome (Titelleiste, Schließen-Punkt) kostet Platz, ohne dass man Fenster bedienen kann. Das OS-Gefühl ist nur Dekoration.
- App-Reihe oben und Tab-Leiste unten zeigen fast dasselbe doppelt.
- Vier große Arbeitsfenster hintereinander, dann eine endlose Finder-Liste.
- Easter Eggs (Papierkorb, Katze, Uhr) sind kaum auffindbar oder fehlen.

## 2. Ziel

Mobil ist kein geschrumpfter Desktop, sondern **dasselbe ywOS auf einem anderen Gerät**: gleiche Materialität (Glas, Grain, Clay, Tageszeit-Farben), gleiche Inhalte, aber die Bedienlogik eines Telefons. Wer zuerst am Handy und später am Rechner kommt (oder umgekehrt), soll merken: das ist dasselbe System.

Messbar:

- In 5 Sekunden klar, wer Yannik ist und was er macht (ohne Scrollen).
- Jedes Projekt in max. 2 Taps erreichbar.
- Daumen-Reichweite: Hauptnavigation im unteren Drittel.
- Kein Inhalt nur über Gesten erreichbar (Barrierefreiheit), Zurück-Geste und Browser-Zurück funktionieren.

## 3. Grundsätzliche Richtungen

|        | A. Homescreen                                                                                                                      | B. Widget-Feed                                                                                                                       | C. App-Switcher                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Idee   | Wie ein echtes Telefon: Homescreen mit App-Icons und Widgets, Tippen öffnet eine App im Vollbild, Wischen oder Zurück schließt sie | Eine scrollbare Seite aus Widgets (Willkommen, Systemmonitor, Projekte als Widget-Stapel), Tippen öffnet Details als Sheet von unten | Sektionen sind Apps im Multitasking-Karussell, man wischt horizontal durch, Tippen vergrößert |
| Dock   | Klassisches Dock unten (4 Apps)                                                                                                    | Schwebende Pille unten, nur 3-4 Ziele                                                                                                | Kein Dock, Karussell ist die Navigation, plus Home-Indikator                                  |
| Stärke | Am konsequentesten "OS", Easter Eggs haben Platz (Papierkorb-App, Katze auf dem Homescreen)                                        | Am nächsten an einer normalen Website, schnell lesbar                                                                                | Am überraschendsten, sehr spielerisch                                                         |
| Risiko | Erste Ansicht wirkt wie ein Menü, Inhalt ist einen Tap entfernt                                                                    | Weniger OS-Gefühl                                                                                                                    | Horizontales Wischen ist schlecht auffindbar, Barrierefreiheit aufwendig                      |

Mischformen sind möglich, z.B. A mit einem großen Willkommens-Widget als erster Bildschirm.

## 4. Offene Fragen an Yannik

1. Erste Ansicht: Soll man sofort Inhalt sehen (Name, wer du bist) oder darf es zuerst wie ein Homescreen wirken?
2. Dock: Behalten (unten, wie iPhone), zur schwebenden Pille machen, oder ganz durch eine andere Navigation ersetzen?
3. Wie "echt" soll das Telefon sein: Statusleiste mit Uhrzeit/Akku, Sperrbildschirm beim ersten Laden, Benachrichtigungen (z.B. "Neues Training" als Push)?
4. Welche Easter Eggs mobil zwingend: Katze, Papierkorb, 2001-Browser, Systemmonitor, Über-Fenster?
5. Case Studies mobil: Vollbild-App mit Zurück-Geste oder Sheet von unten?
6. Querformat und Tablet: mobil-Layout, Desktop-Layout oder eigenes?

## 4b. Antworten (28.11.)

- **Kein Telefon im Telefon.** Am Rechner funktioniert ywOS, weil der Bildschirm eine Oberfläche ist. Am Handy wirkt ein nachgebautes iOS (Statusleiste, Akku, Homescreen) doppelt. Mobil übernimmt die **Designsprache** von ywOS, nicht die Bedienlogik eines Telefons.
- Statusleisten-Elemente (Uhr, Akku, Leistung) holen ihn nur halb ab: höchstens in einem Prototyp als Variante zeigen.
- Erste Ansicht: Man muss sofort sehen, dass er es ist. Ein kurzer Ladescreen ist denkbar, soll in Prototypen ausprobiert werden.
- Easter Eggs mobil: Katze, Papierkorb, 2001-Browser ja, wenn sie passen.
- Case Studies: offen, Prototypen sollen Varianten zeigen.
- Tablet/Querformat: Grenze festlegen, ab der die Desktop-Oberfläche keinen Sinn mehr hat, nach Best Practice und am Gerät prüfen.

## 4c. Breakpoints (Vorschlag nach gängiger Praxis)

- Entscheidung nur über CSS (Media Queries), kein User-Agent-Sniffing, damit Server-Rendering und Hydration nicht flackern.
- **Desktop-Oberfläche** ab 1024 px Breite und mindestens ca. 700 px Höhe (iPad quer, Laptops, Desktop). Touch muss dort trotzdem funktionieren (Tap statt Hover, größere Trefferflächen bei `pointer: coarse`).
- **Mobil-Ansicht** unter 1024 px (Telefone, iPad hoch, kleine Fenster). Zwischen 600 und 1023 px darf die Mobil-Ansicht zweispaltig werden.
- Die Grenze wird am echten iPad (hoch und quer) und am Telefon geprüft und ggf. verschoben.

## 5. Vorgehen (Vorschlag)

1. Fragen aus Abschnitt 4 klären.
2. Drei klickbare Mobil-Konzepte (A, B, C bzw. Mischformen nach den Antworten) als HTML-Prototypen in einem Telefon-Rahmen, nebeneinander auf einer Vergleichsseite, plus jeweils direkt am echten Handy testbar.
3. Yannik testet am eigenen Telefon, wählt eine Richtung.
4. Feinplanung: Screen-Liste, Navigation (Routen, Zurück-Verhalten), Gesten, Übergänge, Barrierefreiheit, Tablet-Verhalten.
5. Umsetzung als `MobileShell` in der Next.js-App.

## 6. Entscheidung (28.11.)

Basis: **A "Oberfläche"**. Übernehmen aus C:

1. "Wohin?"-Live-Suche über alle Projekte und Bereiche, erreichbar über die ywOS-Pille, Suchfeld im Daumenbereich.
2. Ladescreen in Login-Optik: Monogramm YW + Name + "Wünkernel lädt", ohne Klick, ohne Passwort-Gag, verschwindet selbst.

Zu verbessern an A: weniger leere Tapete über dem Namen, Seite deutlich kürzer (Finder kompakt/eingeklappt, Über mich knapper), Katze nur an sichtbaren Stellen.
