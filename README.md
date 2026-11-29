# homepage

Neue persönliche Homepage von Yannik Wünker, gebaut als kleines Betriebssystem: **ywOS**.
Frosted Glass auf Korn, Clay-Icons, Dock, Menüleiste mit Kölner Uhr und Trainingslast,
Tageszeit nach Kölner Sonnenzeiten, eine Katze, ein Papierkorb und eine Zeitmaschine mit
allen bisherigen Homepages.
Design-Grundlage: der Prototyp `yw-os` (nicht im Repo).

## Entwicklung

Voraussetzungen: Node 24 (`.nvmrc`), pnpm.

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm check          # alles: env, lint, typecheck, unit tests, build, E2E
```

Einzeln: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`
(Playwright startet selbst `next start` auf Port 3100 gegen den Build; vorher `pnpm build`).

Zum Zeigen und Testen: `?zeit=22:30` spult die Kölner Uhr vor (Nacht), `?zeit=07:30` Morgen.
Im Browser geht das auch über die Uhr oben rechts, mobil über den Uhr-Chip im Hero.

Dort sitzt auch der Schalter "Tageszeit: Köln · Hell · Dunkel". "Köln" folgt der echten
(oder vorgespulten) Kölner Zeit, "Hell" erzwingt die Tag-, "Dunkel" die Nacht-Phase. Die
Wahl gilt nur für den Besuch: Sie lebt im OS-Zustand des Root-Layouts, übersteht also
clientseitige Navigation, wird aber nirgends gespeichert (kein Storage, kein Cookie); nach
einem Reload gilt wieder "Köln". Vorrang, stärkster zuerst (`src/lib/time/phase-mode.ts`):

1. `?zeit=` gewinnt, solange es gilt. Der Schalter ist dann gesperrt und sagt, warum; der
   Regler verschiebt die vorgegebene Zeit. "Echte Zeit" hebt `?zeit=` für den Besuch auf
   und gibt den Schalter frei (ein Reload mit `?zeit=` in der Adresse setzt es wieder).
2. "Hell" oder "Dunkel".
3. "Köln": die Phase der Uhrzeit. Wer bei "Hell" oder "Dunkel" den Regler bewegt, schaltet
   damit zurück auf "Köln", sonst hätte der Regler keine sichtbare Wirkung.

## Wo Yannik schreibt

Alle Texte stehen in [`content/`](content/). Alles in eckigen Klammern ist ein Platzhalter
und erscheint gelb gestrichelt, z.B. `[Intro, 1-2 Sätze, Yannik]`: einfach überschreiben.

| Datei                           | Erscheint                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `content/seiten/intro.mdx`      | Willkommensfenster unter dem Namen                                                   |
| `content/seiten/ueber-mich.mdx` | Fenster `ueber-mich.txt`                                                             |
| `content/seiten/kontakt.mdx`    | Satz im Kontaktfenster                                                               |
| `content/projekte/<slug>.mdx`   | Case Study unter `/projekte/<slug>`; `teaser` im Frontmatter steht im Arbeitsfenster |

Fakten (Stack, Jahre, Links, Bilder, Ordner fertig/archiv) stehen in
`src/content/projects.ts` und `src/content/profile.ts`, Impressum und Datenschutz in
`src/content/legal.ts`. Der Name des OS steht nur in `src/config/site.ts`.
Fragen und belegte Fakten zum Schreiben liegen in Yanniks Notizen außerhalb des Repos.
`pnpm test` meckert bei Gedankenstrichen (Halbgeviert, Geviert) und Emoji.

## Struktur

```
content/              Yanniks Texte (MDX)
public/2001/          yannikwuenker.de, Stand 2001 (statisch, unter /2001)
public/zeitmaschine/  Screenshots der früheren Homepages (AVIF) für die Zeitmaschine
src/app/              Routen: /, /projekte/[slug], @modal (Case Study als Fenster), /zeitmaschine, Impressum, Datenschutz
src/components/os/    OS: Fenster, schwebende Fenster, Menüleiste, Dock, Katze, Apps, Zustand
src/components/desktop/  die Schreibtische: Start, Arbeit, Dateien (Finder), Über mich
src/components/content/  Case Study, Rechtstexte, MDX-Platzhalter
src/shells/           Desktop- und Mobil-Shell hinter einem Interface (docs/adr/0002)
src/lib/              Kölner Uhr und Sonne, Fenster-Manager, Content-Loader, Trainingsdaten
src/styles/           Tokens und Grundoptik (aus dem Prototyp)
tests/unit, tests/e2e Vitest und Playwright
assets/               Bilder als Quelle für next/image (live/: Screenshots, projects/: je Projekt)
docs/                 ADRs, Deploy, Strava, Mobil-Planung
```

Entscheidungen: [`docs/adr/`](docs/adr/). Für Agenten: [`AGENTS.md`](AGENTS.md).

## Trainingsdaten

Systemmonitor und "Last" in der Menüleiste lesen `TrainingSource` aus `src/lib/training`.
`index.ts` wählt pro Aufruf: Sind `STRAVA_CLIENT_ID` und `STRAVA_CLIENT_SECRET` gesetzt, liest
`strava.ts` den Cache `DATA_DIR/activities.json` (Default `/data`), sonst liefert `demo.ts`
feste Beispielwerte. Fehlt der Cache, zeigt auch die Strava-Quelle die Beispielwerte. Beide
Fälle sind in der Oberfläche als Beispieldaten markiert.

Sync, Token und Webhook sind aus der portfolio-garage portiert (`src/lib/strava`, Routen unter
`src/app/api/strava`, CLI `node scripts/strava.mts`). Einrichtung, Sportarten, Datenschutz und
die Übernahme von der Garage: [`docs/STRAVA.md`](docs/STRAVA.md).

## Phasen

1. Informationssammlung (nicht im Repo)
2. Seitenstruktur (nicht im Repo)
3. Design-Prototypen (nicht im Repo)
4. Umsetzung - Next.js-App (dieser Stand)
