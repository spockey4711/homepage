# Strava

Wie die Trainingsdaten auf die Homepage kommen und wie die Homepage die Strava-Anbindung von
der portfolio-garage übernimmt. Der Code ist aus der Garage portiert (`lib/strava/`, Routen
`app/api/strava/*`, CLI `scripts/strava.mts`), nur an Next 16 angepasst und ohne den
Fuelivo-Plan.

## Überblick

```
Garmin -> Strava -> POST /api/strava/webhook   Event mit id, Antwort sofort,
                                                Abruf in after(), schreibt den Cache
                    POST /api/strava/sync      Host-Cron mit Bearer-Secret, Fallback,
                                                holt die letzte Woche plus alles Neue
                    DATA_DIR/activities.json   der Cache, nur der Sync schreibt ihn
                        -> src/lib/training/strava.ts  Systemmonitor und "Last"
```

| Datei                                 | Aufgabe                                                                                                        |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `src/lib/strava/`                     | Token, API, Aktivität, Cache, Sync, Webhook. Framework-frei, relative `.ts`-Imports, läuft auch als plain Node |
| `src/app/api/strava/webhook/route.ts` | `GET`: Subscription-Challenge. `POST`: Event annehmen, 200, Verarbeitung in `after()`                          |
| `src/app/api/strava/sync/route.ts`    | `POST` mit `Authorization: Bearer <STRAVA_SYNC_SECRET>`, synchron, 502 bei Fehler                              |
| `src/lib/training/sports.ts`          | Strava-Typ auf Sportart des Systemmonitors                                                                     |
| `src/lib/training/strava.ts`          | `StravaSource`: Cache lesen, Last und "Letztes Training" berechnen, Fallback auf Demo                          |
| `src/lib/training/index.ts`           | Wählt die Quelle pro Aufruf aus der Env                                                                        |
| `scripts/strava.mts`                  | `auth`, `subscribe <url>`, `unsubscribe`, `sync`, `summary`                                                    |

Kein Seitenaufruf spricht mit Strava. Die Seiten sind statisch vorgerendert, nur
Systemmonitor und "Last" sind dynamische Löcher, die pro Aufruf den Cache lesen
(`readTrainingSummary()`, docs/adr/0006). Der Build sieht weder Keys noch Cache und rendert
nur Platzhalter. Nach jedem Sync oder Webhook zeigt schon der nächste Aufruf den neuen Stand.

## Umgebung

Dieselben Namen wie in der Garage, die Werte lassen sich 1:1 kopieren. Alle nur auf dem
Server, nie `NEXT_PUBLIC_`.

| Variable               | Inhalt                                                              |
| ---------------------- | ------------------------------------------------------------------- |
| `STRAVA_CLIENT_ID`     | Client-ID der Strava-App                                            |
| `STRAVA_CLIENT_SECRET` | Client-Secret der Strava-App                                        |
| `STRAVA_VERIFY_TOKEN`  | Zufallsstring, den Strava bei der Webhook-Validierung zurückschickt |
| `STRAVA_SYNC_SECRET`   | Bearer-Secret des Host-Crons                                        |
| `DATA_DIR`             | Token-Datei und Cache. Default `/data` (das Volume). Lokal `data`   |

Die Quelle schaltet auf Strava, sobald `STRAVA_CLIENT_ID` und `STRAVA_CLIENT_SECRET` gesetzt
sind. Fehlen sie, oder liegt noch kein Cache in `DATA_DIR`, zeigt der Systemmonitor die
Beispieldaten mit dem Hinweis "Beispieldaten, später Strava". Mit echten Daten steht dort
"Powered by Strava".

### Wo der Refresh-Token liegt

Nicht in der Env. Strava gibt bei jedem Refresh einen neuen Refresh-Token aus, deshalb liegt
er in einer Datei, die die App selbst fortschreibt: `DATA_DIR/strava-token.json`
(`athleteId`, `accessToken`, `refreshToken`, `expiresAt`), geschrieben über eine Temp-Datei
und `rename`, Mode 600. `validTokens()` erneuert den Access-Token 5 Minuten vor Ablauf und
schreibt die Datei zurück; Webhook und Cron, die gleichzeitig refreshen wollen, warten
aufeinander.

In der Garage kam die Datei so in den Container (`portfolio-garage/docs/BETRIEB.md`,
"Strava", Schritt 2 und 3): einmalig lokal `node scripts/strava.mts auth` (schreibt
`data/strava-token.json` am Rechner, Callback auf `localhost:8721`), dann per `scp` nach
`/tmp` auf dem Server, `docker compose cp` ins Volume `/data` und `chown` auf den
Container-Benutzer. Seitdem rotiert der Token nur noch im Volume. Die lokale Kopie in
`portfolio-garage/data/` ist veraltet und darf nicht mehr benutzt werden (siehe unten).

### Was aus dem Garage-Volume mitkommt

Das Volume `/data` der Garage (Docker-Volume `garage_data`, Stack `/opt/containers/garage`)
hält genau zwei Dateien Zustand:

| Datei               | Muss mit?     | Warum                                                                                                                                                                                                         |
| ------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `strava-token.json` | Ja            | Der einzige gültige Refresh-Token. Ohne ihn hilft nur ein neues `auth`                                                                                                                                        |
| `activities.json`   | Ja, empfohlen | 400 Tage Aktivitäten im selben Format (`version: 1`), dazu FTP und die Fuelivo-Pläne der Garage unter `plans`. Ohne ihn holt der erste Sync 400 Tage nach und der Systemmonitor zeigt bis dahin Beispieldaten |

Sonst nichts: keine Datenbank, keine weiteren Dateien. Liegengebliebene `*.tmp`-Dateien
eines abgebrochenen Schreibvorgangs bleiben zurück.

## Sportarten

| Sportart  | Strava-Typ                                                                                                                                                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gym       | `WeightTraining`, `Workout`                                                                                                                                                                                                            |
| Hockey    | `Workout` mit "Hockey" im Namen (Groß/Klein egal)                                                                                                                                                                                      |
| Laufen    | `Run`, `TrailRun`, `VirtualRun`                                                                                                                                                                                                        |
| Schwimmen | `Swim`                                                                                                                                                                                                                                 |
| Rad       | `Ride`, `VirtualRide`, `GravelRide`, `MountainBikeRide`, `EBikeRide`, ... zählt in Gesamtlast, Tageskurve und "Letztes Training" (nur Dauer, z.B. "Rad, 21 min"), ohne eigene Zeile im Systemmonitor (Entscheidung Yannik, 28.11.2026) |

Alles andere (Wandern, Gehen, Tennis, HIIT, ...) zählt nicht. Die Trainingslast ist die
Bewegungszeit der letzten 7 Tage (Kölner Kalendertage) gegen 6 Stunden als 100 %; jede
Sportart mit eigener Zeile zeigt ihren Anteil auf derselben Skala; zusammen mit Rad ergeben sie die Gesamtlast. Der
Graph zeigt diesen gleitenden Wert für die letzten 18 Tage.

## Datenschutz

Öffentlich, also im HTML der Seite, stehen nur: Sportart, Lastwerte, beim letzten Training
Distanz und Bewegungszeit (Gym und Hockey nur die Dauer) sowie Tag und grobe Tageszeit
("heute Morgen", "gestern Abend", "vor 4 Tagen"). Nicht öffentlich: Herzfrequenz, Name der
Aktivität (wird nur für die Hockey-Erkennung gelesen), minutengenaue Startzeit, Ort. GPS,
Polyline und Koordinaten werden gar nicht erst geparst. Auch Relative Effort bleibt im Cache.
Als privat markierte Aktivitäten zählen wie alle anderen mit, aber nur zusammengefasst:
in Last, Last je Sport, Tageskurve und "Letztes Training", mit denselben Feldern wie oben
(Entscheidung Yannik, 28.11.2026: fast alle Einheiten der letzten Wochen sind privat, ohne
sie stand die Seite auf "Last 0"). Im Cache auf dem Server stehen weiter Name und
Herzfrequenz, wie in der Garage; er verlässt den Server nicht.

Die Datenschutzerklärung hat einen Abschnitt "Trainingsdaten aus Strava" als markierten
Platzhalter nach Vorlage der Garage (`src/content/legal.ts`).

## Lokal

```
cd ~/ProgrammierProjekte/aktiv/homepage
# .env mit den vier Strava-Werten aus der Garage, ohne sie anzuzeigen, Mode 600
( umask 077; grep -E '^STRAVA_(CLIENT_ID|CLIENT_SECRET|VERIFY_TOKEN|SYNC_SECRET)=' \
    ../portfolio-garage/.env >> .env && printf 'DATA_DIR=data\n' >> .env )
chmod 600 .env
grep -c '^STRAVA_' .env          # erwartet: 4
```

`node scripts/strava.mts summary` zeigt, was der Systemmonitor aus `data/activities.json`
machen würde. `auth` und `sync` lokal nur, wenn die Homepage auf dem Server **nicht** mit
Strava läuft (siehe nächster Abschnitt).

## Warum Garage und Homepage nicht gleichzeitig laufen dürfen

Beide hängen an derselben Strava-App und demselben Athleten. Strava gibt bei jedem Refresh
einen neuen Refresh-Token aus, der alte gilt danach nicht mehr. Liegt dieselbe
`strava-token.json` in zwei Containern, refresht der eine irgendwann (spätestens nach den
6 Stunden, die ein Access-Token gilt), bekommt einen neuen Refresh-Token und schreibt ihn in
_sein_ Volume. Der andere hält weiter den alten, sein nächster Refresh scheitert, er ist
ausgesperrt, bis jemand neu autorisiert oder die Datei erneut kopiert. Wer zuerst refresht,
gewinnt, deshalb wirkt der Fehler zufällig und taucht erst Stunden nach dem Kopieren auf.
Dazu kommt: Eine Strava-App hat genau eine Webhook-Subscription, Events gehen also ohnehin
nur an einen der beiden. Dasselbe gilt für die alte lokale Kopie in
`portfolio-garage/data/strava-token.json`: ein lokales `sync` damit kann den Token des
Servers entwerten.

## Übernahme von der Garage

Reihenfolge: Garage-Sync stoppen, Token und Cache kopieren, Webhook umziehen, Homepage-Sync
starten. Kein Befehl gibt einen Wert aus; Secrets landen nur in Dateien mit Mode 600.

Annahmen, vor dem Start prüfen und die Variablen anpassen:

- Die Homepage läuft schon auf dem Server als Compose-Stack in `/opt/containers/homepage`,
  Service `web`, Volume `data` unter `/data` (Docker-Volume `homepage_data`), Port auf
  Loopback `$PORT`, öffentlich unter `https://yannikwuenker.de` mit der Route
  `/api/strava/webhook`. Dockerfile, `compose.yaml` und Deploy beschreibt `docs/DEPLOY.md`.
- `compose.yaml` verlangt wie das der Garage `IMAGE_TAG` und `HOST_PORT`, also braucht
  jedes `docker compose`-Kommando im Stack-Verzeichnis beide Variablen.

```
ssh contabo
GARAGE=/opt/containers/garage
HOMEPAGE=/opt/containers/homepage
PORT=3002                       # Loopback-Port der Homepage, anpassen
docker volume ls --format '{{.Name}}' | grep -E '^(garage|homepage)_data$'   # beide da?
```

### 1. Garage-Sync stoppen (Cron, Webhook)

Cron auf dem Host entfernen. Die Zeile enthält in der Garage das Secret, deshalb nur zählen,
nicht anzeigen:

```
crontab -l | grep -c '/api/strava/sync'            # 1 = Garage-Cron vorhanden
crontab -l | grep -v '/api/strava/sync' | crontab -
crontab -l | grep -c '/api/strava/sync'            # erwartet: 0
```

(Liegt der Cron bei root: dieselben drei Zeilen mit `sudo crontab -l` bzw. `sudo crontab -`.)

Webhook-Subscription löschen, am Rechner im Homepage-Repo mit der `.env` aus "Lokal"
(dieselben App-Schlüssel wie die Garage). Gibt nur Subscription-IDs aus:

```
cd ~/ProgrammierProjekte/aktiv/homepage
node scripts/strava.mts unsubscribe
```

Ab hier ruft nichts mehr die Garage-Strava-Routen auf. Ein paar Sekunden warten, damit ein
letztes Event in `after()` fertig schreibt.

### 2. Token-Datei und Cache kopieren

Von Volume zu Volume, ohne Umweg über das Dateisystem des Hosts. Danach bekommt die Garage
ihren Token weggenommen, damit sie ihn nie wieder refreshen kann; ihr Cache bleibt, sie
zeigt weiter den letzten Stand.

```
docker run --rm -v garage_data:/from:ro -v homepage_data:/to alpine sh -c '
  cp /from/strava-token.json /from/activities.json /to/ &&
  chown "$(stat -c %u:%g /to)" /to/strava-token.json /to/activities.json &&
  chmod 600 /to/strava-token.json /to/activities.json &&
  ls -ln /to'
docker run --rm -v garage_data:/d alpine \
  mv /d/strava-token.json /d/strava-token.json.moved-to-homepage
```

`ls -ln` zeigt nur Rechte, Besitzer und Größe. Der `chown` setzt die Dateien auf den Besitzer
des Volume-Wurzelverzeichnisses, also den Benutzer, als der der Homepage-Container schreibt
(wie in der Garage: `/data` gehört dem App-Benutzer).

Env der Homepage aus der Garage-`.env`, ohne Ausgabe, Mode 600. `DATA_DIR` bleibt weg, das
Image setzt `/data`:

```
cd "$HOMEPAGE"
( umask 077; touch .env; grep -E '^STRAVA_(CLIENT_ID|CLIENT_SECRET|VERIFY_TOKEN|SYNC_SECRET)=' \
    "$GARAGE/.env" >> .env )
chmod 600 .env
grep -c '^STRAVA_' .env          # erwartet: 4
stat -c '%a' .env                # erwartet: 600
```

Den Container neu anlegen, damit er die `.env` liest (`restart` reicht nicht):
`docker compose up -d` im Stack-Verzeichnis. Prüfen, dass die Route lebt und den
Verify-Token kennt, ohne ihn zu senden (erwartet `403`; `500` heißt: Env fehlt):

```
curl -s -o /dev/null -w '%{http_code}\n' \
  'https://yannikwuenker.de/api/strava/webhook?hub.mode=subscribe&hub.verify_token=falsch&hub.challenge=x'
```

### 3. Webhook-Subscription auf die neue Callback-URL umziehen

Am Rechner im Homepage-Repo. Strava ruft dabei `GET` auf die neue URL mit `hub.challenge` und
dem Verify-Token, den die Homepage jetzt aus ihrer `.env` kennt:

```
node scripts/strava.mts subscribe https://yannikwuenker.de/api/strava/webhook
```

Erwartet: "Subscription <id> auf https://yannikwuenker.de/api/strava/webhook angelegt." Die
"Authorization Callback Domain" der Strava-App bleibt `localhost`, sie gilt nur für `auth`.

### 4. Homepage-Sync starten

Header-Datei für den Cron, Mode 600, das Secret steht damit weder in der Crontab noch in
einer Ausgabe:

```
cd "$HOMEPAGE"
( umask 077; printf 'Authorization: Bearer %s\n' \
    "$(sed -n 's/^STRAVA_SYNC_SECRET=//p' .env)" > strava-sync.header )
stat -c '%a' strava-sync.header  # erwartet: 600
curl -fsS -X POST -H @strava-sync.header "http://127.0.0.1:$PORT/api/strava/sync"
```

Der erste Sync antwortet `{"fetched":<n>,"total":<m>}` und holt alles ab 7 Tage vor der
neuesten Aktivität im Cache, also auch, was während der Umstellung ohne Webhook ankam. Dann
den Cron eintragen (alle 6 Stunden, wie in der Garage):

```
( crontab -l 2>/dev/null; echo "0 */6 * * * curl -fsS -X POST -H @$HOMEPAGE/strava-sync.header http://127.0.0.1:$PORT/api/strava/sync > /dev/null" ) | crontab -
crontab -l | grep -c '/api/strava/sync'            # erwartet: 1
```

### Kontrolle

- Startseite: Systemmonitor zeigt "Powered by Strava" statt "Beispieldaten, später Strava".
  Der Build kennt keinen Cache, deshalb stehen direkt nach einem Deploy bis zu 5 Minuten
  (oder bis zum ersten Sync) noch die Beispieldaten da.
- Nach dem nächsten Training: `docker compose logs web | grep -i strava` ohne Fehler, die
  Seite zeigt es spätestens 5 Minuten nach dem Webhook.
- Token rotiert im neuen Volume (nur das Datum, kein Inhalt):
  `docker run --rm -v homepage_data:/d alpine stat -c '%y' /d/strava-token.json`.
- Garage: `/api/strava/sync` und Webhook-Verarbeitung melden "No Strava token", ihre Seite
  zeigt den letzten Stand. Die Strava-Zeilen in `$GARAGE/.env` können raus.

### Zurück zur Garage

Dieselben Schritte in die andere Richtung: Homepage-Cron entfernen, `unsubscribe`,
`strava-token.json` aus `homepage_data` zurück nach `garage_data` kopieren (die
`.moved-to-homepage`-Datei ist inzwischen veraltet), in der Garage
`node scripts/strava.mts subscribe https://garage.yannikwuenker.de/api/strava/webhook` und ihren
Cron wieder eintragen. Ist der Token verloren: `node scripts/strava.mts auth` lokal und die Datei
wie in der Garage beschrieben ins Volume bringen.
