# ywOS

Die persönliche Homepage von Yannik Wünker, gebaut als kleines Betriebssystem.
Live auf **[yannikwuenker.de](https://yannikwuenker.de)**.

![ywOS am Desktop, mittags](docs/images/desktop-tag.jpg)

<p>
  <img src="docs/images/desktop-nacht.jpg" alt="ywOS am Desktop, nachts" width="64%">
  <img src="docs/images/mobil-tag.jpg" alt="ywOS mobil, mittags" width="17%">
  <img src="docs/images/mobil-nacht.jpg" alt="ywOS mobil, nachts" width="17%">
</p>

## Was es kann

- **Ein Desktop im Browser:** Fenster lassen sich ziehen, stapeln und minimieren, dazu ein
  Dock, eine Menüleiste und ein Finder mit den Projekten. Case Studies öffnen als Fenster über
  dem laufenden System und sind trotzdem eigene, serverseitig gerenderte Seiten.
- **Tageszeit nach Köln:** Farben und Licht folgen den echten Sonnenzeiten in Köln (Morgen,
  Tag, Abend, Nacht). Über die Uhr lässt sich der Tag vorspulen oder Hell und Dunkel
  erzwingen, ohne dass etwas gespeichert wird. Die Fenster werfen den Schatten der Kölner
  Sonne: Azimut und Höhe kommen aus derselben Rechnung wie die Sonnenzeiten, morgens fällt
  der Schatten nach Westen, abends warm nach Osten, nachts weich und bläulich.
- **Systemmonitor mit echten Trainingsdaten:** Die Trainingslast der letzten 7 Tage kommt aus
  Strava, aktualisiert per Webhook. Gezeigt werden nur zusammengefasste Werte: Sportart,
  Dauer, Distanz, grobe Tageszeit.
- **Mobil eine eigene Oberfläche** statt eines geschrumpften Desktops: derselbe DOM, neu
  angeordnet, mit Suche ("Wohin?") und Sheets, die sich mit der Zurück-Geste schließen.
- **Easter Eggs:** eine Katze, ein Papierkorb, der sich nicht leeren lässt, eine Zeitmaschine
  durch alle früheren Homepages und yannikwuenker.de im Stand von 2001.

## Technik

- [Next.js 16](https://nextjs.org) (App Router, Cache Components), React 19, TypeScript strict
- Plain CSS mit Custom Properties, keine UI-Bibliothek
- Inhalte als MDX, Fakten typisiert in `src/content/`
- Vitest (Unit, Coverage-Schwellen) und Playwright (8 Geräteprofile inkl. WebKit, axe für
  Barrierefreiheit)
- Docker-Image (Next standalone) hinter nginx auf einem eigenen Server, Analytics mit
  selbst gehostetem Umami ohne Cookies

Die wichtigsten Entscheidungen stehen als ADR in [`docs/adr/`](docs/adr/):

| ADR                                                           | Thema                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| [0001](docs/adr/0001-case-studies-als-intercepting-routes.md) | Case Study als Fenster über dem OS und als eigene Seite      |
| [0002](docs/adr/0002-shells-pro-formfaktor.md)                | Desktop- und Mobil-Shell hinter einem Interface              |
| [0003](docs/adr/0003-inhalte-mdx-und-typisierte-daten.md)     | Inhalte als MDX, Fakten als typisierte Daten                 |
| [0005](docs/adr/0005-mobil-oberflaeche.md)                    | Die mobile Oberfläche                                        |
| [0006](docs/adr/0006-trainingsdaten-zur-laufzeit.md)          | Statische Hülle, Trainingsdaten pro Aufruf                   |
| [0007](docs/adr/0007-benutzer-wechseln.md)                    | Benutzer wechseln: Rollen in der URL, pro Rolle vorgerendert |
| [0008](docs/adr/0008-bedienungshilfen.md)                     | Bedienungshilfen: Anzeige-Einstellungen für diesen Besuch    |
| [0009](docs/adr/0009-blog.md)                                 | Blog: Fenster und eigene Seiten, Randnotizen, Feed           |
| [0010](docs/adr/0010-ohne-javascript.md)                      | Ohne JavaScript: was nicht geht, weicht oder wird ein Link   |

## Lokal starten

Voraussetzungen: Node 26 (`.nvmrc`) und pnpm.

```bash
pnpm install
pnpm dev     # http://localhost:3000
```

Ohne Strava-Zugangsdaten zeigt der Systemmonitor markierte Beispieldaten. `?zeit=22:30` in der
Adresse spult die Kölner Uhr vor. `?als=recruiting` (oder `studium`, `hockey`) ordnet die
Startseite für eine Rolle an, wie "Benutzer wechseln" im Systemmenü (ADR 0007); beides
lässt sich kombinieren.

```bash
pnpm check   # env, lint, typecheck, Unit-Tests, Build, E2E gegen den Build
```

Einzeln: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.
Playwright startet selbst `next start` gegen den Build (Port 3100, änderbar mit `E2E_PORT`).

## Aufbau

```
content/                 Texte (MDX): Intro, Über mich, Kontakt, Case Studies
public/2001/             yannikwuenker.de, Stand 2001 (statisch, unter /2001)
public/zeitmaschine/     Screenshots der früheren Homepages
src/app/                 Routen, @modal (Case Study als Fenster), API für Strava
src/components/os/       Fenster, Menüleiste, Dock, Katze, Apps, OS-Zustand
src/components/desktop/  die Bereiche: Home, Arbeit, Dateien (Finder), Über mich
src/shells/              Desktop- und Mobil-Shell
src/lib/                 Kölner Uhr und Sonne, Fenster-Manager, Content, Strava, Trainingsdaten
src/styles/              Tokens und Grundoptik
tests/                   Vitest (unit), Playwright (e2e), Deploy-Tests
deploy/                  Docker-Deploy auf den Server, nginx-Vorlage
docs/                    ADRs, Deploy, Strava, Mobil-Planung
```

Weiterführend: [`docs/DEPLOY.md`](docs/DEPLOY.md) (Build und Deploy),
[`docs/STRAVA.md`](docs/STRAVA.md) (Trainingsdaten und Datenschutz),
[`AGENTS.md`](AGENTS.md) (Regeln für Coding-Agents in diesem Repo).

## Inhalte

Alle sichtbaren Texte schreibt Yannik selbst, sie stehen in [`content/`](content/). Fakten wie
Stack, Jahre und Links stehen in `src/content/*.ts`, der Name des Systems nur in
`src/config/site.ts`. `pnpm test` lehnt Gedankenstriche und Emoji in sichtbarem Text ab.
