# 0006 Trainingsdaten zur Laufzeit, Hülle statisch (Cache Components)

Status: angenommen, 2026-11-28

## Kontext

Systemmonitor, kompakter Monitor (mobil) und "Last" in der Menüleiste lesen den Strava-Cache
(`DATA_DIR/activities.json`). Bisher hat das Root-Layout die Zusammenfassung gelesen und
mit `revalidate = 300` statisch ausgeliefert. Beim `docker build` gibt es aber weder die
Strava-Variablen (sie stehen nur in der `.env` des Containers) noch das `/data`-Volume. Der
Build hat deshalb die Demo-Daten ("Beispieldaten, später Strava", "Last 54") ins HTML
gebacken, und nach jedem Deploy lieferte der Origin sie bis zur ersten Regeneration aus,
obwohl Env und Cache im Container vorhanden waren.

## Entscheidung

`cacheComponents` ist an (Partial Prerendering, Next 16), `partialPrefetching` bewusst aus
(siehe unten). Alles bleibt statisch vorgerendert bis auf drei kleine dynamische Löcher:

- `TrainingLoad` (Menüleiste), `SystemMonitor` (Inhalt des Fensters, das Fenster selbst
  bleibt in der Hülle) und `MonitorCompact` stecken je in einem `<Suspense>`.
- Alle drei lesen über `readTrainingSummary()` (`src/lib/training/index.ts`). Die Funktion
  ruft zuerst `connection()` auf, kann also nie im Build laufen, und ist mit React `cache`
  pro Request dedupliziert: eine Cache-Datei-Lesung pro Seitenaufruf.
- Die Fallbacks sind dieselben Komponenten mit `summary = null`: gleiche Boxen, gleiche
  Zeilen (alle vier Prozesse, eine Zeile "Letztes Training", eine Hinweiszeile), Werte als
  `--`, für Screenreader ausgeblendet (`aria-hidden` bzw. `inert`). Kein Layout Shift.
- Die Demo-Daten kommen nur noch zur Laufzeit, wenn wirklich keine Strava-Keys gesetzt sind
  oder noch kein Cache existiert (unverändert in `selectTrainingSource`).
- Sync und Webhook rufen kein `revalidatePath` mehr auf: Der nächste Seitenaufruf liest den
  neuen Cache, die Seite ist sofort aktuell, auch "heute" und "gestern".

Folgen der Umstellung, die nicht direkt mit den Trainingsdaten zu tun haben:

- `src/lib/content/mdx.ts` liest und kompiliert MDX synchron (`readFileSync`,
  `evaluateSync`). Ein asynchrones `fs.readFile` zählt unter Cache Components als
  ungecachte Laufzeit-I/O und würde die Seiten aus der Hülle drängen. Weil Next für das
  Loch den Server-Component-Baum pro Request neu rendert, merkt sich `mdx.ts` das
  Kompilat je Dateiinhalt (sonst rund 8 ms MDX-Kompilieren pro Aufruf).
- `dynamicParams = false` gibt es unter Cache Components nicht mehr. Die Seiten rufen schon
  `notFound()` für unbekannte Slugs auf; ohne Partial Prefetching rendert Next eine
  unbekannte Route komplett zur Laufzeit und antwortet mit echtem 404 (E2E-Tests
  "unknown ... are a 404"). Das HTML ist dann aber ein Fehler-Dokument
  (`<html id="__next_error__">`), das React im Browser komplett rendert: Die `<head>`-Skripte
  laufen dort nicht, und das Titel-Template des Layouts fehlt. `HeadScriptFallback` setzt
  `data-js` und die Systemeinstellungen nach, die 404-Seite setzt ihren Titel absolut
  (E2E: "suggests case studies from the real projects" in `tests/e2e/not-found.spec.ts`).
- Der Router behält die verlassene Seite im DOM, versteckt durch React `<Activity>`. Daraus
  folgt dreierlei: Globale `:root:has(.case-page)`-Regeln würden weiter greifen, deshalb
  setzen Seiten mit Zurück-Pille ihre globalen Regeln über `RouteStyle`/`HidePill`
  (`<style>`, das Activity beim Verstecken abschaltet, wie in der Next-Doku empfohlen).
  `getElementById` findet Elemente der versteckten Seite, deshalb fragen Dock, "Last" und
  "Wohin?" über `byIdOnPage()` nur sichtbare Elemente ab. Es gibt kurzzeitig zwei
  `<main id="main">`, deshalb springt `SkipLink` nach der Hydration zum sichtbaren.
  E2E: "pages the router keeps hidden" in `tests/e2e/os.spec.ts`.

### Warum `partialPrefetching: false`

Mit `true` bettet Next 16.4 in jede HTML-Antwort eine zweite Kopie des RSC-Payloads der Route
ein (App Shell für den Client-Cache). Gemessen auf `/`: 64 KB statt 40 KB gzip, Lighthouse
mobil FCP 905 -> 1055 ms und LCP etwa +100 ms, Desktop LCP 745 -> 785 ms. Außerdem bekäme
eine unbekannte Route die App Shell mit Status 200, ein Proxy müsste das 404 vorziehen. Ohne
Partial Prefetching gibt es beides nicht, Prefetching verhält sich wie bisher. Next will den
Schalter im nächsten Major entfernen; dann neu messen und, falls der doppelte Payload noch
da ist, die 404 per `proxy.ts` sichern.

## Verworfene Wege

- **Route Handler `/api/training`, Monitor lädt clientseitig.** Die Zahlen kämen erst nach
  Hydration und einem zweiten Round Trip, ohne JavaScript nie. Der Platzhalter stünde
  sichtbar lange da, und ein CDN-Cache mit `s-maxage=300` hielte nach einem Sync bis zu fünf
  Minuten den alten Stand. Mehr Code (Route, Client-Fetch, Fehlerzustand) für ein
  schlechteres Ergebnis.
- **Nur `revalidatePath("/")` nach Sync und Webhook, Build ohne Trainingsdaten.** Löst den
  ersten Aufruf nach einem Deploy nicht: ISR liefert zuerst die Build-Fassung aus und
  regeneriert im Hintergrund. Bis zum ersten Sync fehlten die Zahlen ganz.
- **Ganze Seite dynamisch** (`connection()` im Layout): jede Seite würde pro Request komplett
  gerendert, TTFB und Last steigen, ohne Gewinn.

## Auswirkungen auf Performance und Cache

- Die Hülle (HTML, CSS, Fonts, LCP-Element) kommt aus dem Prerender-Cache und wird sofort
  gestreamt. Das Loch kostet eine JSON-Lesung (höchstens 400 Tage Aktivitäten) und kommt im
  selben Response; lokal ersetzt es den Platzhalter vor dem ersten Paint. Lighthouse (lokal,
  je 3 Läufe, vorher -> nachher): Desktop LCP 745 -> 745 ms, mobil 3530-3756 -> 3455-3611 ms,
  FCP gleich, CLS 0, Accessibility, Best Practices und SEO 100. HTML auf `/` gzip 27 -> 40 KB
  (der zweite Teil des Streams, Platzhalter und Daten).
- Weil jede Seite ein dynamisches Loch hat (das Layout trägt die Menüleiste), sendet Next
  für HTML `Cache-Control: private, no-cache, no-store`. Nginx reicht das durch
  (`deploy/nginx`, Map für `private|no-store`), es gibt also kein `max-age=60` mehr für HTML
  in Browser oder Cloudflare. Jeder Seitenaufruf erreicht den Origin, der aber nur die
  fertige Hülle plus das Loch ausliefert. Statische Assets bleiben `immutable`.
- Serverlast: Ein HTML-Aufruf kostet jetzt einen Render statt einer Datei, lokal etwa
  16 ms statt 10 ms. Für die Homepage auf dem VPS unerheblich. Auf einem bis zur Sättigung
  ausgelasteten Rechner (viele parallele Browser) braucht der gestreamte Response aber
  deutlich länger als eine statische Datei, weil jede Etappe des Streams auf einen freien
  Event-Loop-Durchlauf wartet. Das betrifft vor allem lokale E2E-Läufe neben anderer Last.
- Aktualität: sofort nach jedem Sync oder Webhook, ohne Revalidierung.

## Test

`pnpm test:training` (`tests/deploy/training-runtime.e2e.sh`) baut das echte Image ohne
Strava-Env, startet es auf 127.0.0.1:3315 mit Dummy-Keys und einem Beispiel-Cache in einem
temporären `DATA_DIR` und prüft, dass schon der erste Aufruf die Zahlen des Caches zeigt und
keine Demo-Daten, dass weder Namen noch Herzfrequenz oder Relative Effort im HTML stehen, und
ohne Keys die markierten Demo-Daten. Gegen den Stand vor dieser Entscheidung schlägt er fehl.

## Nachtrag: Commits der Werkbank (2026-11-30)

Die Werkbank (Live-Chip "baut gerade: ...", `src/content/werkbank.ts`) zeigt die letzten
öffentlichen Commits des aktuellen Projekts. Anders als die Trainingsdaten sind sie kein
Laufzeit-Loch, sondern Teil der statischen Hülle:

- `readCommits()` (`src/lib/werkbank/read-commits.ts`) ist eine `"use cache"`-Funktion. Der
  Build holt die Commits (der Docker-Build hat Netz, braucht keine Secrets), danach erneuert
  der Server sie im Hintergrund: `cacheLife("hours")` nach einer guten Antwort,
  fünf Minuten nach einem Fehler, `"max"` ohne Repo. Kein `<Suspense>` nötig,
  kein Request wartet je auf GitHub, und keine IP eines Besuchers geht an GitHub.
- Das Layout reicht die gerenderten Zettel als Slot an `Apps` (`werkbankNotes`); das
  Fenster ist eine Client-Komponente, die Zettel bleiben Server-HTML.
- Fehler (offline, Timeout nach 4 s, Rate Limit 403/429, leere oder kaputte Antwort) werden
  zu `unavailable`: ein Zettel "GitHub gerade nicht erreichbar" mit Link aufs Repo. Ohne
  öffentliches Repo liegt ein Zettel mit Yanniks Satz da. Ohne Token: höchstens zwölf Anfragen
  pro Stunde, auch während GitHub ausfällt, weit unter dem Limit von 60 pro Stunde und IP.
- Folge: Weil das Layout auf jeder Seite die Werkbank trägt, revalidiert die Hülle jeder Seite
  höchstens im Takt dieses Caches (mit Repo stündlich, sonst 30 Tage). Eine Neuberechnung
  kostet einen Render im Hintergrund, für die Homepage unerheblich.
- Verworfen: Commits im Browser von der GitHub-API laden (IP der Besucher, Rate Limit pro
  Besucher, Platzhalter bis nach der Hydration) und ein `<Suspense>`-Loch mit `connection()`
  (jeder Seitenaufruf würde auf GitHub warten oder einen eigenen Cache brauchen).

## Nachtrag: Erster Paint und Seiten ohne JavaScript (2026-12-01)

- **Kein Paint vor der fertigen Hülle.** Das Layout setzte `<link rel="expect"
href="#shell-end" blocking="render">`; `#shell-end` war das letzte Element der
  statischen Hülle. Kommt das HTML in Teilen an, malte Chromium vorher eine halbe Seite,
  und die Blobs der Tapete (Prozent der Seitenhöhe) sprangen, sobald der Rest kam
  (CLS bis 1, HOME-124, HOME-145, Messung in `docs/QUALITAET.md`). Die Löcher stehen nach
  der Marke und halten den ersten Paint nicht auf.
  Abgelöst durch HOME-151 (Nachtrag 2026-12-01, unten).
- **Gleiche Boxen für jeden Wert.** "Last" in der Menüleiste und die große Zahl im
  Systemmonitor reservieren Platz für drei Ziffern; vorher war "Last 54" breiter als
  "Last --", und die Menüleiste rückte beim Eintreffen der Zahlen um 4 px.
  E2E: "keep their boxes in every state of the data" in `tests/e2e/layout-shift.spec.ts`.
- **Ohne JavaScript bleibt der Platzhalter.** React schreibt den Inhalt eines Lochs
  versteckt ans Ende des Dokuments und setzt ihn mit einem Inline-Skript an seinen Platz.
  Ohne Skript passiert das nie: Menüleiste und Monitor zeigen "--". Der verworfene Weg
  oben (Route Handler) hätte dasselbe Ergebnis. Gelöst in
  [ADR 0010](0010-ohne-javascript.md) (HOME-149): Ohne JavaScript fehlen die
  Trainingskästen ganz.

## Nachtrag: Tapete zuletzt statt Paint anhalten (2026-12-01, HOME-151)

- Firefox kennt `rel="expect"` nicht, ältere Safari-Versionen auch nicht. Statt den
  ersten Paint anzuhalten, steht die seitenlange Ebene der Tapete (`.wall`) jetzt als
  letztes Element der statischen Hülle im DOM, nach allem, was die Seitenhöhe bestimmt.
  Ihre Blobs entstehen erst mit der endgültigen Höhe und bewegen sich nie; die Löcher
  danach halten ihre Boxen. Link und Marke `#shell-end` sind entfernt: Sie verhinderten
  nur noch ein kurzes Bild ohne Blobs auf langsamen Verbindungen und hielten dafür den
  ersten Paint der ganzen Hülle auf.
