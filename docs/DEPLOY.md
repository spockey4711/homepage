# Deploy-Runbook

ywOS hat Portfolio2-public auf `yannikwuenker.de` abgelöst. Das Muster
ist das der Garage: GitHub Actions baut das Image, schiebt es nach GHCR und deployt per SSH.
Auf dem Server wird nichts gebaut. Ohne Actions-Minuten gibt es einen zweiten Weg vom Mac aus,
der das Image auf dem Server baut: Abschnitt 11.

```
push auf main ─▶ Gate (check:env, lint, typecheck, unit, build, Playwright)
              ─▶ Image ghcr.io/spockey4711/homepage:sha-<7> und :latest
              ─▶ Deploy beta (Environment "beta", sofort): beta.yannikwuenker.de
              ─▶ Release (Environment "production", nach Freigabe durch Yannik):
                 dasselbe Image auf yannikwuenker.de
Deploy = scp compose.yaml + deploy-remote.sh, dann
         IMAGE_TAG=sha-<7> HOST_PORT=<vars.HOST_PORT> bash deploy-remote.sh
```

Seit 30.11.2026 geht ein Merge nicht mehr direkt live, sondern erst auf die Beta (Abschnitt 13).

| Datei                                     | Zweck                                                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Dockerfile`                              | Node 26 Alpine, Next standalone, User `homepage`, Healthcheck auf `/`, `/data` für Strava                            |
| `compose.yaml`                            | `127.0.0.1:${HOST_PORT}:3000`, optionale `.env`, Volume `data:/data`, `restart: unless-stopped`                      |
| `deploy/deploy-remote.sh`                 | pull, Standby starten, `up -d`, je bis 90 s auf healthy warten, sonst Rollback (Abschnitt 15)                        |
| `deploy/deploy-from-mac.sh`               | Deploy ohne Actions: `git archive` per SSH auf den Server, dort bauen, dann `deploy-remote.sh`                       |
| `deploy/nginx/yannikwuenker.de.conf`      | Apex und www, Proxy auf 3002 (Backup 3022), Cloudflare-Real-IP, HSTS, Cache-Regeln, 503-Seite                        |
| `deploy/nginx/beta.yannikwuenker.de.conf` | Beta, Proxy auf 3014 (Backup 3024), HSTS, noindex, kein HTML-Cache, 503-Seite                                        |
| `deploy/security-headers.json`            | Soll der Antwort-Header für Produktion und Beta, gelesen vom Header-Check (Abschnitt 14)                             |
| `.github/workflows/ci.yml`                | Gate in zwei Stufen (docs/QUALITAET.md), Image, Deploy auf die Beta (Push und `workflow_dispatch` auf `main`)        |
| `.github/workflows/release.yml`           | Produktion: wartet auf Freigabe, deployt dann das Beta-Image; per Hand auch für Rollbacks                            |
| `.github/workflows/deploy.yml`            | Gemeinsamer Deploy-Job für Beta und Produktion, prüft danach die Header (Abschnitt 14)                               |
| `.github/workflows/uptime.yml`            | Uptime-Monitor alle 15 Minuten, Strava-Cache und Header täglich, Aktualität wöchentlich, je ein Issue (Abschnitt 12) |

Konventionen in diesem Runbook: `ssh contabo` ist dein SSH-Alias für den VPS. Befehle mit
`sudo` brauchen dein Passwort. Werte von Secrets werden nie ausgegeben; wo ein Befehl eine
Datei liest, steht der Pfad als Platzhalter in `<...>`.

Port-Plan beim Go-live: Vorschau zuerst auf **3014** (vorher prüfen, siehe 3.1), nach dem
Umschalten auf **3002**, den Port von Portfolio2-public. Der nginx-Block des Apex zeigte schon
auf 3002, daher brauchte das Umschalten keine nginx-Änderung. Heute: Produktion auf 3002
(Standby 3022), Beta auf 3014 (Standby 3024), Abschnitte 13 und 15. Die Abschnitte 1 bis 6
beschreiben die einmalige Einrichtung und das Umschalten; sie sind erledigt und bleiben für
einen Neuaufbau hier.

## 0. Voraussetzungen

- Der Stand, der live gehen soll, liegt auf `main`; die Pipeline deployt nur `main`.
- `pnpm check` ist lokal grün.

## 1. GitHub-Repo anlegen

### Entscheidung: privat oder öffentlich

|                     | privat                                                                                                                                 | öffentlich                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inhalt              | unkritisch                                                                                                                             | Research, Struktur, Schreibbögen, Prototypen und Moodboard liegen außerhalb des Repos; die Historie wird vor dem Veröffentlichen bereinigt, damit weder diese Notizen noch der Name des NDA-Capstone-Projekts darin stehen |
| GHCR-Paket          | privat, Server braucht `docker login ghcr.io` (ist für portfolio-public vermutlich schon da, siehe 3.2)                                | kann öffentlich gestellt werden, dann ohne Login                                                                                                                                                                           |
| Environment-Secrets | nur mit GitHub Pro (Student Pack) oder Team. Ohne: Secrets und Variablen auf Repo-Ebene setzen, der Workflow liest beide Ebenen gleich | immer verfügbar                                                                                                                                                                                                            |
| Actions-Minuten     | 2000 min/Monat frei, ein Lauf mit Playwright braucht grob 10 min                                                                       | unbegrenzt                                                                                                                                                                                                                 |

### 1.1 Repo anlegen (ohne Push)

Im Haupt-Checkout:

```bash
cd ~/ProgrammierProjekte/aktiv/homepage

# Variante privat
gh repo create spockey4711/homepage --private --source . --remote origin \
  --description "Persönliche Homepage als kleines Desktop-OS"

# Variante öffentlich (erst nach dem Bereinigen oben)
gh repo create spockey4711/homepage --public --source . --remote origin \
  --description "Persönliche Homepage als kleines Desktop-OS"
```

### 1.2 Environment "production" anlegen

```bash
gh api -X PUT repos/spockey4711/homepage/environments/production \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/spockey4711/homepage/environments/production/deployment-branch-policies \
  -f name=main -f type=branch
```

Damit darf nur `main` nach production deployen. (Privat ohne Pro: Schritt überspringen,
`environment: production` im Workflow legt dann nur eine Anzeige an.)

### 1.3 Deploy-Key erzeugen

Eigenes Schlüsselpaar nur für dieses Repo, ohne Passphrase:

```bash
ssh-keygen -t ed25519 -N '' -C 'github-actions homepage deploy' -f ~/.ssh/homepage_deploy
```

Den öffentlichen Teil beim Deploy-User der Garage eintragen. Der Deploy-User steht in der
Variable der Garage:

```bash
gh variable get DEPLOY_USER -R spockey4711/portfolio-garage
# als dein Server-User, mit dem Namen von oben statt <deploy-user>:
ssh contabo "sudo -u <deploy-user> tee -a ~<deploy-user>/.ssh/authorized_keys >/dev/null" < ~/.ssh/homepage_deploy.pub
```

### 1.4 Secrets und Variablen setzen

Namen (alle im Environment `production`; privat ohne Pro: `--env production` weglassen):

| Art      | Name                 | Inhalt                                                  |
| -------- | -------------------- | ------------------------------------------------------- |
| Secret   | `DEPLOY_SSH_KEY`     | privater Schlüssel aus 1.3                              |
| Variable | `DEPLOY_USER`        | wie in der Garage                                       |
| Variable | `DEPLOY_HOST`        | wie in der Garage                                       |
| Variable | `DEPLOY_KNOWN_HOSTS` | wie in der Garage (gepinnter Host-Key)                  |
| Variable | `HOST_PORT`          | `3014` während der Vorschau, `3002` nach dem Umschalten |

```bash
R=spockey4711/homepage
gh secret set DEPLOY_SSH_KEY --repo $R --env production < ~/.ssh/homepage_deploy
for v in DEPLOY_USER DEPLOY_HOST DEPLOY_KNOWN_HOSTS; do
  gh variable get $v -R spockey4711/portfolio-garage | gh variable set $v --repo $R --env production
done
gh variable set HOST_PORT --repo $R --env production --body 3014
gh variable list --repo $R --env production
```

Der private Schlüssel liegt danach nur in GitHub und in `~/.ssh/homepage_deploy`.

Umami (cookielose Webanalyse wie auf der bisherigen Seite) als **Repo-Variablen**, nicht im
Environment: Der Image-Job läuft ohne Environment und backt beide Werte beim Build ins Image.
Ohne sie bleibt das Tracking-Skript weg. Die Website-ID ist dieselbe wie auf der bisherigen
Seite: GitHub-Variable `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` in `spockey4711/Portfolio-public`
(dort im Deploy-Workflow) oder im Umami-Dashboard unter `https://analytics.yannikwuenker.de`.
Soll die neue Seite getrennt zählen, dort eine eigene Website anlegen und deren ID nehmen.

```bash
gh variable set NEXT_PUBLIC_UMAMI_SRC --repo $R --body https://analytics.yannikwuenker.de/script.js
gh variable set NEXT_PUBLIC_UMAMI_WEBSITE_ID --repo $R --body <website-id>
```

## 2. Pakete und Workflow-Rechte

Nichts zu tun: Der Workflow schiebt mit dem `GITHUB_TOKEN` (`packages: write`). Das Paket
`homepage` entsteht beim ersten Push auf `main` und wird über das Label
`org.opencontainers.image.source` mit dem Repo verknüpft.

## 3. Server vorbereiten

### 3.1 Port prüfen

```bash
ssh contabo 'ss -ltnH "sport = :3014"; docker ps --format "{{.Names}} {{.Ports}}" | grep -E ":(3002|3014)->" || true'
```

Erwartet: keine Zeile für 3014, genau eine für 3002 (portfolio-prod). Ist 3014 belegt, den
nächsten freien Port nehmen und `HOST_PORT` entsprechend setzen.

### 3.2 GHCR-Login des Deploy-Users prüfen

Zeigt nur Registry-Namen, keine Zugangsdaten:

```bash
ssh contabo "sudo -u <deploy-user> sh -c 'jq -r \".auths // {} | keys[]\" ~/.docker/config.json'"
```

Steht `ghcr.io` dabei, reicht das (ein klassisches PAT mit `read:packages` gilt für alle deine
Pakete). Sonst einmalig als Deploy-User einloggen, das Token kommt aus einer Datei und wird
nicht angezeigt:

```bash
ssh contabo "sudo -u <deploy-user> docker login ghcr.io -u spockey4711 --password-stdin" < <datei-mit-pat>
```

### 3.3 Verzeichnis und .env anlegen

Gleicher Besitzer wie bei der Garage:

```bash
ssh contabo 'sudo install -d -m 750 -o "$(stat -c %U /opt/containers/garage)" -g "$(stat -c %G /opt/containers/garage)" /opt/containers/homepage'
```

Die Seite braucht heute keine Variable (`.env.schema`). Trotzdem gleich eine leere `.env` mit
Modus 600 anlegen, damit später nur noch Werte dazukommen:

```bash
ssh contabo "sudo -u <deploy-user> sh -c 'umask 077 && touch /opt/containers/homepage/.env && stat -c \"%a %U %n\" /opt/containers/homepage/.env'"
```

Strava-Variablen (`docs/STRAVA.md`): lokale Datei außerhalb des Repos kopieren, ohne dass Werte im Terminal
erscheinen:

```bash
ssh contabo "sudo -u <deploy-user> sh -c 'umask 077 && cat > /opt/containers/homepage/.env'" < <lokale-env-datei>
```

## 4. Erster Deploy auf den Vorschau-Port

```bash
cd ~/ProgrammierProjekte/aktiv/homepage
git push -u origin main
gh run watch --repo spockey4711/homepage
```

Der Deploy-Job startet den Container `homepage-web-1` auf `127.0.0.1:3014`. Portfolio2-public
läuft unverändert weiter auf 3002.

### 4.1 Vorschau testen (SSH-Tunnel, keine Server-Änderung)

```bash
ssh -N -L 3300:127.0.0.1:3014 contabo
```

Dann im Browser `http://localhost:3300`, und in einem zweiten Terminal:

```bash
for p in / /projekte/fuelivo /2001 /datenschutz /impressum; do
  curl -s -o /dev/null -w "$p %{http_code}\n" http://localhost:3300$p
done
ssh contabo 'docker inspect -f "{{.Config.Image}} {{.State.Health.Status}}" homepage-web-1; cat /opt/containers/homepage/.deployed-tag'
```

## 5. Umschalten des Apex auf Port 3002

Ablauf: alten Container stoppen (nicht löschen), den laufenden Homepage-Tag auf 3002 neu
starten, dann `HOST_PORT` umstellen. Ausfall: wenige Sekunden. Während des Umschaltens nichts
auf `main` pushen.

```bash
ssh contabo
# 1. Alten Container und seinen Tag für den Rückweg notieren
OLD=$(docker ps --filter publish=3002 --format '{{.Names}}'); echo "$OLD"
docker inspect -f '{{.Config.Image}}' "$OLD" | tee ~/portfolio-prod-vor-umschalten.txt
echo "$OLD" >> ~/portfolio-prod-vor-umschalten.txt

# 2. Stoppen, nicht löschen. unless-stopped startet ihn auch nach einem Reboot nicht neu.
docker stop "$OLD"

# 3. Homepage mit dem geprüften Tag auf 3002
cd /opt/containers/homepage
ref=$(cat .deployed-tag)   # <repo>:<tag>, etwa ghcr.io/spockey4711/homepage:sha-<7> oder homepage:sha-<7>
IMAGE_REPO=${ref%:*} IMAGE_TAG=${ref##*:} HOST_PORT=3002 bash deploy-remote.sh
exit
```

Lokal, damit künftige Deploys auf 3002 landen (beim Weg ohne Actions stattdessen immer
`HOST_PORT=3002` mitgeben, Abschnitt 11):

```bash
gh variable set HOST_PORT --repo spockey4711/homepage --env production --body 3002
```

Prüfen:

```bash
curl -sI https://yannikwuenker.de/ | grep -iE '^(HTTP|cache-control|cf-cache-status|strict-transport)'
curl -s https://yannikwuenker.de/ | grep -o '<title>[^<]*'
curl -s -o /dev/null -w '%{http_code}\n' https://yannikwuenker.de/projekte/fuelivo
curl -s -o /dev/null -w '%{http_code}\n' https://yannikwuenker.de/2001
curl -sI https://www.yannikwuenker.de/ | grep -iE '^(HTTP|location)'
```

Fällt Schritt 3 durch (kein healthy innerhalb von 90 s), sofort Abschnitt 7 ausführen.

## 6. nginx-Vorlage einspielen (nach dem Umschalten)

Kein Deploy spielt nginx-Dateien ein, das geht nur von Hand mit `sudo`. Ob der Server die
Vorlage hat, zeigt der Header-Check (Abschnitt 14). Erledigt: Seit 01.12.2026 liegen die
Vorlagen aus dem Repo für Apex und Beta auf dem Server (HOME-103), seit HOME-108 mit
Standby-Upstream (Abschnitt 15).

Die Vorlage bringt Cloudflare-Real-IP, HSTS, einen kurzen HTML-Cache (Next schickt sonst
`s-maxage=31536000`) und den langen Cache für `/_next/static`. Was sich beim ersten
Einspielen gegenüber der alten Server-Datei geändert hat, steht in 14.1, die Befehle für jede
spätere Änderung der Vorlagen in 14.2. Nach einer Header-Änderung den Cloudflare-Cache leeren
(14.3).

## 7. Rollback

### Auf einen älteren Homepage-Stand

Automatisch: `deploy-remote.sh` startet bei einem fehlgeschlagenen Deploy den Tag aus
`.deployed-tag` neu und der Workflow-Lauf wird rot. Von Hand:

```bash
ssh contabo 'cd /opt/containers/homepage && IMAGE_TAG=sha-<7> HOST_PORT=3002 bash deploy-remote.sh'
```

Lokal gebaute Images (Abschnitt 11) mit `IMAGE_REPO=homepage` davor. Tags: `docker images
ghcr.io/spockey4711/homepage` bzw. `docker images homepage` auf dem Server oder die Paketseite
auf GitHub.
Alternativ in Actions den Deploy-Job eines älteren Laufs mit "Re-run" neu starten.

### Zurück zu Portfolio2-public

```bash
ssh contabo
docker stop homepage-web-1
docker start "$(tail -1 ~/portfolio-prod-vor-umschalten.txt)"
docker ps --filter publish=3002 --format '{{.Names}} {{.Image}} {{.Status}}'
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3002/
exit
```

Danach verhindern, dass der nächste Push auf `main` den Port wieder übernimmt:

```bash
gh variable set HOST_PORT --repo spockey4711/homepage --env production --body 3014
```

Wurde in Abschnitt 6 die nginx-Datei ersetzt, kann sie bleiben (sie proxyt ebenfalls auf 3002).
Sonst Backup zurückspielen wie oben.

Endgültig aufräumen erst nach einigen ruhigen Tagen: `cd /opt/containers/portfolio-prod &&
docker compose down` (dazu ggf. die Variablen setzen, die die dortige `compose`-Datei verlangt).

## 8. Zertifikat prüfen

Laut Audit vom 22.10.2026 war `certbot.service` fehlgeschlagen; das portfolio-Zertifikat lief
laut Audit am 30.11.2026 ab. Vor dem Umschalten prüfen:

```bash
ssh contabo
sudo certbot certificates
systemctl list-timers certbot.timer
systemctl status certbot.service --no-pager | head -20
sudo journalctl -u certbot.service -n 50 --no-pager
sudo certbot renew --dry-run
# Was der Origin wirklich ausliefert (Cloudflare prüft das bei "Full (strict)"):
echo | openssl s_client -connect 127.0.0.1:443 -servername yannikwuenker.de 2>/dev/null \
  | openssl x509 -noout -subject -dates -ext subjectAltName
```

In Cloudflare unter SSL/TLS den Modus prüfen: "Full (strict)". Bei "Flexible" oder "Full"
fiele ein abgelaufenes Origin-Zertifikat nicht auf. Schlägt `renew --dry-run` für einzelne
Namen fehl (etwa eine nicht mehr genutzte Subdomain), blockiert das den Timer nicht
für die anderen, steht aber jedes Mal im Log; den toten Namen mit
`sudo certbot delete --cert-name <name>` entfernen.

## 9. Entscheidung: Analytics

**Offen, vor dem Umschalten entscheiden.** Heute läuft auf dem Apex Umami
(`analytics.yannikwuenker.de`, Port 3001). Die neue Seite bindet kein Umami-Skript ein, und die
Datenschutzerklärung (`src/content/legal.ts`) sagt ausdrücklich: keine Cookies, keine
Webanalyse, kein Fehlertracking, keine Dienste Dritter im Browser.

- **Ohne Analytics** (Stand des Codes): nichts zu tun. Die Umami-Website für
  `yannikwuenker.de` liefert ab dem Umschalten keine Daten mehr; Umami selbst kann weiterlaufen.
- **Mit Umami:** Skript in `src/app/layout.tsx` einbinden, die Datenschutzerklärung um einen
  Abschnitt zu Umami ergänzen (Text schreibst du) und den Satz "keine Webanalyse" ändern. Erst
  danach deployen.

## 10. Nach dem Go-live

- Uptime Kuma: Monitor für `https://yannikwuenker.de/` anlegen oder umstellen.
- `README.md` des GitHub-Profils und das Homepage-Feld von Portfolio-public auf die neue Seite
  ausrichten.
- Die curl-Karte bekommt später einen eigenen `location = /`-Block mit `Vary: Accept, User-Agent`
  (Kommentar in `deploy/nginx/yannikwuenker.de.conf`).

## 11. Deploy ohne Actions

Für die Zeit ohne Actions-Minuten. `deploy/deploy-from-mac.sh` macht vom Mac aus, was sonst der
Workflow macht, nur dass das Image auf dem Server gebaut wird statt in GHCR zu liegen:

```
Mac: sauberer Working Tree, optional pnpm check, Umami-Werte per gh variable get
 ─▶ git archive HEAD (nur getrackte Dateien) per ssh nach /opt/containers/homepage/src-<7>
 ─▶ Server: docker build (nativ amd64, BuildKit falls vorhanden) als homepage:sha-<7>
 ─▶ Server: compose.yaml + deploy-remote.sh aus src-<7>, dann
    IMAGE_REPO=homepage IMAGE_TAG=sha-<7> HOST_PORT=<port> bash deploy-remote.sh
```

- `HOST_PORT` ist ohne Angabe **3014** (Vorschau). Erst `HOST_PORT=3002` deployt auf den Apex.
- Health-Check und automatischer Rollback sind dieselben wie beim Actions-Weg, und bis
  `deploy-remote.sh` startet, bleibt der laufende Container unangetastet. Bricht der Build ab,
  steht das ganze Log in `/opt/containers/homepage/build.log`.
- Aufgeräumt wird nur Eigenes: die drei neuesten `src-*`-Verzeichnisse und die drei neuesten
  `homepage:sha-*`-Images bleiben, `docker image prune` läuft nur über das Label dieses Repos.
- Das Skript ruft nie `sudo` auf. Fehlt etwas, das `sudo` oder eine Entscheidung braucht, gibt
  es den Befehl aus und bricht ab.
- `--skip-check` überspringt `pnpm check`, `--dry-run` zeigt nur die Befehle. Weitere
  Einstellungen (`DEPLOY_HOST`, `DEPLOY_DIR`, ...) stehen im Kopf des Skripts.
- Getestet wird der ganze Ablauf mit `pnpm test:deploy` gegen das lokale Docker (Port 3314,
  räumt danach alles weg, Docker muss laufen).
- `pnpm test:training` prüft am echten Image, dass die Trainingszahlen aus der Laufzeit kommen
  und nie aus dem Build (Port 3315, docs/adr/0006).
- Beide laufen in CI im Job "Deploy tests" der vollen Stufe (Push auf `main`, nachts,
  `workflow_dispatch`), nicht auf Pull Requests; die Beta wartet auf sie.

### 11.1 Erster Vorschau-Deploy

1. Port prüfen wie in 3.1 (3014 frei).
2. Verzeichnis anlegen, einmalig mit deinem Passwort:

   ```bash
   ssh -t contabo 'sudo install -d -o yannik -g yannik -m 750 /opt/containers/homepage'
   ```

3. Leere `.env` mit Modus 600 (die Seite braucht heute keine Variable):

   ```bash
   ssh contabo 'umask 077 && touch /opt/containers/homepage/.env'
   ```

4. Trockenlauf, dann der echte Deploy auf 3014 vom Haupt-Checkout aus, mit dem Stand, der live
   gehen soll:

   ```bash
   cd ~/ProgrammierProjekte/aktiv/homepage
   git status --short                       # muss leer sein
   deploy/deploy-from-mac.sh --dry-run
   deploy/deploy-from-mac.sh                # mit pnpm check; sonst --skip-check
   ```

   Die letzte Zeile lautet bei Erfolg `Result: homepage:sha-<7> on 127.0.0.1:3014, health: ok`.

5. Ansehen über einen Tunnel, dann im Browser `http://localhost:3300` und die curl-Schleife aus
   4.1:

   ```bash
   ssh -N -L 3300:127.0.0.1:3014 contabo
   ```

6. Strava separat und später, nach `docs/STRAVA.md` ("Übernahme von der Garage"). Erst die
   Werte in die `.env` (3.3, letzter Befehl), dann Token und Cache ins Volume `homepage_data`.
7. Umschalten auf 3002 wie in Abschnitt 5: alten Container notieren und stoppen, dann statt
   des `deploy-remote.sh`-Aufrufs vom Mac:

   ```bash
   HOST_PORT=3002 deploy/deploy-from-mac.sh --skip-check
   ```

   Ab dann jeden Deploy mit `HOST_PORT=3002`, sonst landet er wieder auf der Vorschau.

### 11.2 Zurück zum Actions-Weg

Öffentliche Repos haben unbegrenzte Actions-Minuten (Tabelle in Abschnitt 1). Nach dem
Öffentlich-Schalten greift der Actions-Weg wieder ohne Änderung: `deploy-remote.sh` zieht ohne
`IMAGE_REPO` das GHCR-Image, und ein Rollback auf ein lokal gebautes Image aus
`.deployed-tag` funktioniert weiter. Zwei Dinge vorher prüfen: Der Deploy-User aus 1.3 muss in
`/opt/containers/homepage` schreiben dürfen (das Verzeichnis gehört nach 11.1 `yannik`; ist der
Deploy-User ein anderer, Gruppe und Modus angleichen), und `vars.HOST_PORT` muss zum aktuellen
Port passen.

## 12. Health-Check und Uptime

`GET /api/health` (`src/lib/health.ts`) antwortet pro Request, nie aus dem Build, mit
`Cache-Control: no-store` und immer HTTP 200, solange die App läuft:

```json
{
  "status": "ok",
  "version": "sha-1a2b3c4",
  "strava": {
    "configured": true,
    "cacheAgeHours": 2.5,
    "lastActivityAt": "2026-11-28"
  }
}
```

- `status` ist `degraded`, wenn die Strava-Schlüssel gesetzt sind, der Cache aber fehlt, nicht
  lesbar ist oder der letzte Sync länger als 13 Stunden her ist (der Cron läuft alle 6 Stunden,
  `docs/STRAVA.md`). Ohne Schlüssel ist er immer `ok`.
- `version` ist der Image-Tag, den `compose.yaml` als `APP_VERSION` setzt, sonst die Version
  aus `package.json`.
- Keine Secrets, keine Aktivitätsdetails; `lastActivityAt` ist nur der Tag der neuesten
  Aktivität, wie ihn die Seite ohnehin zeigt.

`deploy-remote.sh` prüft weiter `/` (Docker-Healthcheck im Container und curl auf den
Loopback-Port): Ein Rollback kann auf ein Image zurückgehen, das `/api/health` noch nicht
kennt, und `/` prüft zusätzlich, dass die Seite rendert.

Der Uptime-Monitor ist `.github/workflows/uptime.yml`, die Logik `scripts/uptime.sh`:

| Check         | Wann              | Prüft                                                                                                        | Issue-Label   |
| ------------- | ----------------- | ------------------------------------------------------------------------------------------------------------ | ------------- |
| `site`        | alle 15 Minuten   | `/` mit 200 und "Yannik Wünker" im HTML, `/api/health` mit 200 und `status`                                  | `uptime`      |
| `strava`      | täglich 06:17 UTC | `/api/health` ist nicht `degraded`                                                                           | `strava`      |
| `headers`     | täglich 06:17 UTC | Antwort-Header wie in `deploy/security-headers.json` (Abschnitt 14)                                          | `headers`     |
| `aktualitaet` | montags 06:41 UTC | kein Prüfdatum zeitgebundener Angaben älter als 90 Tage (`docs/QUALITAET.md`, K5), ohne Request an die Seite | `aktualitaet` |

Jeder Request bekommt einen Browser-User-Agent und zwei Wiederholungen (10 s, 30 s). Schlägt
ein Check fehl, öffnet der Workflow ein Issue mit dem Label (das Label legt er bei Bedarf an)
oder kommentiert das offene; besteht er wieder, schließt er es mit einem kurzen Kommentar. Ein
`degraded` lässt den `site`-Check bestehen, dafür ist der `strava`-Check da. Fordert Cloudflare
den Runner mit einer Challenge heraus, steht das als Warnung im Log, und die Issues bleiben
unverändert: Die Seite wurde dann gar nicht erreicht. Häuft sich das, in Cloudflare eine
WAF-Ausnahme für `/api/health` anlegen. Die Läufe bleiben grün, das Issue ist der Alarm.

Benachrichtigung: GitHub meldet neue Issues und Kommentare nur, wenn du das Repo beobachtest
(`Watch` auf "All Activity" oder "Custom" mit Issues). Lokal ohne Issues ausprobieren:

```bash
scripts/uptime.sh site
BASE_URL=http://127.0.0.1:3000 scripts/uptime.sh strava
scripts/uptime.sh aktualitaet
```

Schedules laufen nur auf `main`, starten oft einige Minuten später und pausieren nach 60 Tagen
ohne Aktivität im Repo; dann in Actions wieder aktivieren. Manuell: `gh workflow run uptime.yml`.

## 13. Beta und Freigabe

Jeder grüne Lauf nach einem Push auf `main` (oder per `workflow_dispatch`) deployt sofort auf
**beta.yannikwuenker.de** (Stack
`/opt/containers/homepage-beta`, Port 3014). Danach startet `release.yml` und wartet im
Environment "production" auf Yanniks Freigabe. Erst dann geht **dasselbe Image** auf den Apex.
Kommen mehrere Merges, bevor freigegeben ist, bleibt nur der neueste wartende Release übrig:
eine Freigabe bringt alles bis dahin live.

Die Zusammenfassung des wartenden Release-Laufs listet, was er bringt: alle PRs seit der
Version, die gerade live ist (`scripts/release-notes.sh`, Stand aus `/api/health`).

Freigeben: GitHub schickt eine Benachrichtigung (Mail, GitHub-App), im Lauf "Release" auf
"Review deployments", "production" anhaken, "Approve and deploy". Oder im Terminal:

```bash
gh run list --workflow release.yml --limit 3        # wartender Lauf
gh run view <id>                                    # zeigt "Waiting for review"
```

Rollback der Produktion auf ein älteres Image (läuft auch durch die Freigabe):

```bash
gh workflow run release.yml -f image-tag=sha-<7>
```

Was die Beta anders macht:

- `X-Robots-Tag: noindex` auf jeder Antwort und ein `robots.txt`, das alles sperrt
  (`deploy/nginx/beta.yannikwuenker.de.conf`). Canonicals zeigen ohnehin auf den Apex.
- Umami zählt nur `yannikwuenker.de` (`data-domains` im Tag), Beta-Besuche zählen nicht.
- Keine Strava-Schlüssel, keine `.env`: die Beta zeigt die markierten Beispieldaten. Zwei
  Stacks mit einem Strava-Token würden sich gegenseitig die Refresh-Tokens ungültig machen.
- HTML wird nie gecacht, ein neuer Deploy ist beim nächsten Neuladen da.

### 13.1 Einrichtung (einmalig)

1. **DNS** in Cloudflare: `A beta -> <Server-IP>`, zuerst "DNS only" (graue Wolke), damit
   certbot das Zertifikat über Port 80 holen kann.
2. **Environments** (GitHub, Settings > Environments):
   - "beta": Variable `HOST_PORT=3014`, keine Schutzregeln. `STANDBY_PORT=3024` siehe
     Abschnitt 15.
   - "production": Variable `HOST_PORT=3002` bleibt als Repo-Variable; Schutzregel "Required
     reviewers" mit Yannik, Deployment-Branches nur `main`.
3. **nginx und Zertifikat** auf dem Server:

   ```bash
   # erst nur der Port-80-Block, damit nginx ohne Zertifikat startet
   sudo tee /etc/nginx/sites-available/beta.yannikwuenker.de >/dev/null <<'NGINX'
   server { listen 80; listen [::]:80; server_name beta.yannikwuenker.de; }
   NGINX
   sudo ln -sf /etc/nginx/sites-available/beta.yannikwuenker.de /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot certonly --nginx -d beta.yannikwuenker.de
   # dann die Vorlage aus dem Repo einspielen
   sudo cp beta.yannikwuenker.de.conf /etc/nginx/sites-available/beta.yannikwuenker.de
   sudo nginx -t && sudo systemctl reload nginx
   ```

4. Danach in Cloudflare die Wolke auf "Proxied" stellen (SSL-Modus "Full (strict)" gilt für
   die ganze Zone). Die Erneuerung läuft wie beim Apex über den Port-80-Block.
5. Den ersten Beta-Deploy macht der nächste Merge; das Stack-Verzeichnis legt `deploy.yml`
   selbst an.

## 14. Sicherheits-Header

Das Soll steht an genau einer Stelle: `deploy/security-headers.json`. Darin stehen die Header
für alle Antworten (`all`) und je Umgebung (`production`, `beta`); ein Wert muss exakt
stimmen, `null` heißt "darf nicht da sein" (etwa `X-Robots-Tag` auf der Produktion). Gesetzt
werden sie an zwei Stellen: die App in `next.config.ts`, alles andere nginx
(`deploy/nginx/*.conf`, heute HSTS und auf der Beta `X-Robots-Tag`).
`tests/unit/security-headers.test.ts` prüft, dass beide Stellen zum Soll passen, auch die
nginx-Falle: Ein `add_header` in einem `location`-Block hebt alle `add_header` des
`server`-Blocks auf, daher muss jeder `location`-Block den vollen Satz tragen.

Der Check gegen die echte Seite ist `scripts/uptime.sh headers`. Er holt die Pfade aus der
Datei (`/`, `/api/health`, `/2001`) und das erste Asset unter `/_next/static/`, das `/`
einbindet, vergleicht die Header der Antwort mit dem Soll und prüft, dass
`http://<host>/` mit 301 auf `https://<host>/` umleitet. Er läuft

- nach jedem Deploy als letzter Schritt von `deploy.yml` (Beta und Produktion): weicht ein
  Header ab, wird der Lauf rot. Auf der Beta heißt das auch: Der Release-Lauf startet nicht,
  weil er nur auf einen grünen CI-Lauf folgt. Ein Rollback per `workflow_dispatch` geht
  weiter.
- nach `deploy/deploy-from-mac.sh` auf Port 3002 oder 3014 (Abschnitt 11).
- täglich im Uptime-Workflow gegen die Produktion, mit dem Issue-Label `headers`. Damit fällt
  auch auf, wenn sich nginx oder Cloudflare ohne Deploy ändern.

Lokal:

```bash
scripts/uptime.sh headers
BASE_URL=https://beta.yannikwuenker.de ENVIRONMENT=beta scripts/uptime.sh headers
```

Einen Header ändern: zuerst `deploy/security-headers.json`, dann `next.config.ts` oder die
nginx-Vorlage, `pnpm test` zeigt Abweichungen. Eine geänderte nginx-Vorlage muss danach von
Hand auf den Server (14.2), sonst schlägt der nächste Deploy fehl.

HSTS steht ohne `includeSubDomains` und ohne `preload`: Nicht für jede Subdomain der Zone ist
klar, dass sie https kann. Erst wenn das für alle geprüft ist, beide ergänzen (in der Datei und
in beiden Vorlagen), `preload` nur zusammen mit einem Eintrag in hstspreload.org.

### 14.1 Was sich beim Einspielen der Apex-Vorlage ändert

Abgleich der alten Server-Datei `/etc/nginx/sites-available/yannikwuenker.de` vor dem
Einspielen am 01.12.2026 mit `deploy/nginx/yannikwuenker.de.conf`. Die Vorlage ist seitdem
auf dem Server, die Tabelle bleibt als Protokoll, was sich dabei geändert hat. Was nur der
`diff` aus 14.2 zeigen konnte, ist so markiert.

| Punkt                         | Vorher auf dem Server                                                                                    | Mit der Vorlage                                                                                         | Risiko                                                                                                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/pork/` (NFC-Sound)          | eigener `location`-Block, Dateien in `/var/www/john-pork`                                                | fällt weg, `/pork` und `/pork/` gehen an Next und antworten 404                                         | gewollt (Entscheidung Yannik 01.12.2026). Ein NFC-Tag, das noch darauf zeigt, landet auf der 404-Seite. Die Dateien löscht ein eigener Befehl in 14.2, Schritt 4                                                                                              |
| Sicherheits-Header            | keiner von nginx auf `/` und `/_next/static/`; die App-Header aus `next.config.ts` kommen an, HSTS fehlt | HSTS `max-age=31536000` auf jeder Antwort, auch auf dem www-Redirect; jede `location` wiederholt ihn    | gering. HSTS ohne `includeSubDomains` gilt nur für den Apex und lässt sich nicht kurzfristig zurücknehmen: Browser merken sich https ein Jahr lang. Der Apex kann https dauerhaft, daher unkritisch                                                           |
| Cache-Control für HTML        | Nexts Wert unverändert (`/2001`: `public, max-age=0`; dynamische Seiten `private, no-store`)             | HTML ohne `private`/`no-store` bekommt `public, max-age=60, must-revalidate`; alles andere bleibt Nexts | gering. Statisches HTML wie `/2001` kann bis zu 60 s alt sein. Verhindert, dass Nexts `s-maxage=31536000` auf vorgerenderten Seiten ein Jahr lang im Cache bleibt                                                                                             |
| Cache-Control `/_next/static` | Nexts Wert (`public, max-age=31536000, immutable`)                                                       | derselbe Wert, von nginx gesetzt                                                                        | keins, die Dateinamen tragen einen Hash                                                                                                                                                                                                                       |
| Cloudflare-Real-IP            | im `diff` nachsehen; außerdem, ob `nginx.conf` oder `conf.d/` sie global setzen                          | `set_real_ip_from` für alle Cloudflare-Bereiche, `real_ip_header CF-Connecting-IP`                      | gering. Ändert nur die Adresse in Logs und für die App. Doppelt (global und im server) ist erlaubt, der server-Block gilt. Veraltete Bereiche zeigen höchstens eine Cloudflare-Adresse statt des Besuchers                                                    |
| gzip                          | im `diff` nachsehen                                                                                      | `gzip on` für Text-Typen ab 1 KB, auch bei Proxy-Antworten                                              | gering. Next und Cloudflare komprimieren ohnehin; schon komprimierte Antworten fasst nginx nicht noch einmal an                                                                                                                                               |
| Upgrade-Header                | im `diff` nachsehen                                                                                      | `Upgrade $http_upgrade` und `Connection "upgrade"` auf `location /`                                     | gering. Die Seite nutzt in Produktion keine WebSockets; Node behandelt `Connection: upgrade` ohne `Upgrade`-Header als normalen Request                                                                                                                       |
| Port                          | 3002                                                                                                     | 3002                                                                                                    | keins                                                                                                                                                                                                                                                         |
| http -> https (Certbot)       | Certbot-Blöcke (`if ($host = ...) return 301`, `# managed by Certbot`), im `diff` nachsehen              | ein eigener Port-80-Block für Apex und www, `return 301 https://yannikwuenker.de...`                    | mittel. Wurde das Zertifikat mit `--webroot` statt `--nginx` geholt, braucht die Erneuerung `/.well-known/acme-challenge/` auf Port 80, und der Block leitet alles um. Schritt 1 zeigt den `authenticator`; bei `webroot` den Block vor dem Ersetzen anpassen |
| www auf 443                   | im `diff` nachsehen                                                                                      | eigener Block mit Redirect auf den Apex, gleiches Zertifikat                                            | gering. Heute leitet Cloudflare `www` schon selbst um. Deckt das Zertifikat `www` nicht ab, den Block weglassen, sonst schlägt nur die Verbindung Cloudflare -> Origin für `www` fehl                                                                         |
| TLS-Zeilen                    | Certbot-Zeilen der alten Datei                                                                           | dieselben vier Pfade unter `/etc/letsencrypt/live/yannikwuenker.de/`                                    | mittel, falls Name oder Pfad abweichen: dann bricht `nginx -t` ab und Schritt 2 spielt das Backup zurück. Abweichende `ssl_`-Zeilen vorher aus der alten Datei übernehmen                                                                                     |
| `listen 443 ssl http2`        | im `diff` nachsehen                                                                                      | alte Schreibweise                                                                                       | keins: ab nginx 1.25.1 nur eine Warnung in `nginx -t`                                                                                                                                                                                                         |

### 14.2 Vorlagen einspielen

Beide Vorlagen liegen seit 01.12.2026 auf dem Server. Diese Schritte gelten für jede spätere
Änderung an `deploy/nginx/*.conf`; danach den Cloudflare-Cache leeren, wenn sich Header
geändert haben (14.3).

Immer aus einem Checkout mit dem Stand, der eingespielt werden soll (`main` nach dem Merge).

**Beta** (gleiche Zertifikatspfade wie die Vorlage, 13.1). Erst ansehen:

```bash
cd ~/ProgrammierProjekte/aktiv/homepage
scp deploy/nginx/beta.yannikwuenker.de.conf contabo:/tmp/beta.yannikwuenker.de.conf
ssh contabo 'diff -u /etc/nginx/sites-available/beta.yannikwuenker.de /tmp/beta.yannikwuenker.de.conf'
```

Dann ersetzen, mit Backup und automatischem Zurückspielen, falls `nginx -t` scheitert:

```bash
ssh -t contabo 'set -e
f=/etc/nginx/sites-available/beta.yannikwuenker.de
b=$HOME/beta.yannikwuenker.de.nginx.bak.$(date +%Y%m%d-%H%M%S)
sudo cp -a "$f" "$b"
sudo install -m 644 /tmp/beta.yannikwuenker.de.conf "$f"
if sudo nginx -t; then sudo systemctl reload nginx; echo "reloaded, backup: $b"
else sudo cp -a "$b" "$f"; echo "nginx -t failed, restored $b" >&2; exit 1; fi'
```

**Apex.** Schritt 1, nur lesen: Unterschiede, Real-IP, Zertifikat und Erneuerungsart.

```bash
cd ~/ProgrammierProjekte/aktiv/homepage
scp deploy/nginx/yannikwuenker.de.conf contabo:/tmp/yannikwuenker.de.conf
ssh -t contabo 'diff -u /etc/nginx/sites-available/yannikwuenker.de /tmp/yannikwuenker.de.conf
grep -rn "real_ip_header\|set_real_ip_from" /etc/nginx/nginx.conf /etc/nginx/conf.d/ || true
sudo certbot certificates 2>/dev/null | grep -A4 "Certificate Name: yannikwuenker.de"
sudo grep -E "authenticator|webroot" /etc/letsencrypt/renewal/yannikwuenker.de.conf'
```

Weicht etwas ab (Tabelle in 14.1), `/tmp/yannikwuenker.de.conf` auf dem Server anpassen oder
die Vorlage im Repo ändern und neu kopieren.

Schritt 2, ersetzen:

```bash
ssh -t contabo 'set -e
f=/etc/nginx/sites-available/yannikwuenker.de
b=$HOME/yannikwuenker.de.nginx.bak.$(date +%Y%m%d-%H%M%S)
sudo cp -a "$f" "$b"
sudo install -m 644 /tmp/yannikwuenker.de.conf "$f"
if sudo nginx -t; then sudo systemctl reload nginx; echo "reloaded, backup: $b"
else sudo cp -a "$b" "$f"; echo "nginx -t failed, restored $b" >&2; exit 1; fi'
```

Schritt 3, prüfen: erst am Origin (ohne Cloudflare), dann öffentlich. Erwartet: HSTS auf `/`
und dem Asset, `/pork/` mit 404.

```bash
ssh contabo 'for h in yannikwuenker.de beta.yannikwuenker.de; do
  curl -skI --resolve $h:443:127.0.0.1 https://$h/ | grep -i "^strict-transport"; done'
asset=$(curl -s https://yannikwuenker.de/ | grep -oE '/_next/static/[^"]+[.]css' | head -1)
for p in / /pork/ "$asset"; do
  echo "== $p"
  curl -sSI "https://yannikwuenker.de$p" | grep -iE '^(HTTP|strict-transport|cache-control)'
done
scripts/uptime.sh headers
BASE_URL=https://beta.yannikwuenker.de ENVIRONMENT=beta scripts/uptime.sh headers
```

Kommt der Header am Origin an, aber nicht öffentlich, entfernt ihn Cloudflare (Rules >
Transform Rules > "Modify Response Header" oder SSL/TLS > Edge Certificates > HSTS prüfen).
Zurück auf den alten Stand: `sudo cp -a <backup> /etc/nginx/sites-available/yannikwuenker.de`,
dann `sudo nginx -t && sudo systemctl reload nginx`.

Schritt 4, nur beim ersten Einspielen der Apex-Vorlage, erst wenn Schritt 3 stimmt und
bewusst getrennt: die Dateien des NFC-Sounds löschen. Erledigt am 01.12.2026,
`/var/www/john-pork` gibt es nicht mehr; der Befehl steht nur noch als Protokoll hier.

```bash
ssh -t contabo 'ls -la /var/www/john-pork && sudo rm -rf /var/www/john-pork && echo removed'
```

### 14.3 Cloudflare-Cache nach Header-Änderungen

Cloudflare speichert cachebare Antworten am Edge, und zwar samt ihren Headern. Eine
Header-Änderung am Origin kommt auf einer gecachten Antwort erst an, wenn die Kopie abläuft
oder der Cache geleert wird. Am 01.12.2026 lieferte der Origin nach dem Einspielen der
Vorlagen HSTS auch auf `/_next/static/`, öffentlich kamen aber die alten Kopien ohne HSTS
(`cf-cache-status: HIT`), und der Header-Check blieb rot.

Was Cloudflare wie lange hält:

| Pfad                     | Cache-Control                           | Folge                                                                                                                     |
| ------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `/_next/static/`         | `public, max-age=31536000, immutable`   | bis zu einem Jahr. Ein Deploy ändert nur die Namen geänderter Dateien; unveränderte Chunks behalten Namen und alte Header |
| `/lebenslauf/*.pdf`      | `public, max-age=3600, must-revalidate` | bis zu einer Stunde                                                                                                       |
| HTML ohne `no-store`     | `public, max-age=60, must-revalidate`   | bis zu einer Minute, auf der Beta gar nicht                                                                               |
| sonst (`public/`, Icons) | Nexts Wert, meist `max-age=0`           | praktisch nicht                                                                                                           |

**Wann leeren:** nach jeder Änderung an Antwort-Headern, die cachebare Pfade betrifft, also
nach dem Einspielen einer geänderten nginx-Vorlage (14.2) und nach einem Deploy, der Header in
`next.config.ts` oder `deploy/security-headers.json` ändert. Erkennbar ist der Fall am
Header-Check: Er meldet einen fehlenden oder alten Header auf dem Asset unter `/_next/static/`,
während derselbe Pfad am Origin stimmt (Befehl in 14.2, Schritt 3). Nicht nötig bei reinen
Inhalts- oder Code-Änderungen: Geänderte Dateien bekommen neue Namen, HTML läuft nach 60 s ab.

**So leeren (Dashboard):** dash.cloudflare.com, Zone `yannikwuenker.de`, Caching >
Configuration > "Purge Cache".

- "Purge Everything" ist der einfache Weg und für diese Seite unkritisch: Die Assets tragen
  einen Hash, Cloudflare holt sie einmal neu vom Origin. Er leert die ganze Zone, also auch die
  Beta und die anderen Subdomains.
- Gezielter: "Custom Purge" mit "Prefix" `yannikwuenker.de/_next/static/` (und
  `beta.yannikwuenker.de/_next/static/`, wenn die Beta-Vorlage geändert wurde). Bietet das
  Dashboard die Option nicht an, "Purge Everything" nehmen.

Danach prüfen, erwartet `cf-cache-status` `MISS` oder `EXPIRED` und der neue Header, beim
zweiten Aufruf `HIT` mit neuem Header:

```bash
asset=$(curl -s https://yannikwuenker.de/ | grep -oE '/_next/static/[^"]+[.]css' | head -1)
curl -sSI "https://yannikwuenker.de$asset" | grep -iE '^(cf-cache-status|strict-transport)'
scripts/uptime.sh headers
```

**Per API (optional):** Ein API-Token nur mit der Berechtigung "Zone > Cache Purge > Purge",
beschränkt auf die Zone `yannikwuenker.de` (My Profile > API Tokens > Create Token > Custom
token). Die Zone-ID steht in der Übersicht der Zone rechts unten. Den Token nie ins Repo und
nie in die Shell-History schreiben, sondern aus dem Passwort-Manager lesen:

```bash
read -rs CF_API_TOKEN && export CF_API_TOKEN
curl -fsS -X POST "https://api.cloudflare.com/client/v4/zones/<zone-id>/purge_cache" \
  -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json" \
  --data '{"purge_everything":true}' | jq .success
```

Automatisierung: bewusst noch nicht eingebaut. Header ändern sich selten, und die häufigste
Ursache, eine geänderte nginx-Vorlage, spielt ohnehin kein Deploy ein. Ein Purge bei jedem
Deploy würde die ganze Zone (auch die Beta und andere Subdomains) bei jedem Merge leeren. Wird
es doch nötig, wäre der Vorschlag: in `deploy.yml` den Schritt "Check the security headers"
bei einem Fehler einmal wiederholen, nachdem ein Purge gelaufen ist, und das nur, wenn das
Secret `CLOUDFLARE_PURGE_TOKEN` (plus Variable `CLOUDFLARE_ZONE_ID`) gesetzt ist. Beides ist
heute nicht gesetzt; ohne Secret bliebe der Ablauf wie jetzt.

## 15. Deploys ohne 502

Am 01.12.2026 brach ein Lighthouse-Lauf gegen den Apex mit HTTP 502 ab. Ursache:
`docker compose up -d` ersetzt den Container auf demselben Port. Zwischen "Recreate" und dem
Moment, in dem der neue Node-Prozess lauscht, vergehen laut Deploy-Logs 3 bis 6 Sekunden, und
nginx hat in der Zeit kein Ziel: Verbindung abgelehnt oder vorzeitig geschlossen, also 502. Lokal
nachgestellt (nginx vor dem Stack, ein Request alle 50 ms während eines Deploys): 9 bis 12 Antworten
502 pro Deploy. Das passiert bei jedem Deploy auf die Beta und bei jeder Freigabe der Produktion.

### Ablauf mit Standby

`deploy-remote.sh` startet mit `STANDBY_PORT` zuerst eine zweite Kopie des neuen Images als
Compose-Dienst `standby` (Profil `standby`, gleiches Volume, also derselbe Strava-Cache) auf dem
Standby-Port:

```
neues Image als standby auf 3022 ─▶ healthy? nein: standby weg, web unberührt, Exit 1
                                  ─▶ ja: web neu erstellen (3002), nginx weicht auf 3022 aus
                                  ─▶ web healthy ─▶ standby weg (stoppt sauber)
```

nginx (`deploy/nginx/*.conf`) kennt beide Ports als `upstream`: den App-Port zuerst
(`max_fails=0`, er bleibt immer erste Wahl), den Standby-Port als `backup`. Eine abgelehnte oder
abgebrochene Verbindung geht per `proxy_next_upstream` an den Backup, ein POST, der die App schon
erreicht hat, wird nie doppelt geschickt. Außerhalb eines Deploys lauscht auf dem Standby-Port
nichts. Antwortet keiner der beiden (Absturz, Neustart, Deploy ohne Standby), liefert nginx statt
der nackten 502 eine kleine Seite mit Status 503, `Retry-After: 5` und Selbst-Neuladen nach fünf
Sekunden. Fehlerseiten der App selbst reicht nginx unverändert durch.

Lokal nachgestellt mit dieser Konfiguration: zwei Deploys, je rund 300 Requests, keine einzige
Antwort ungleich 200. `pnpm test:deploy` prüft den Ablauf am lokalen Docker (Standby auf 3324):
Während eines zweiten Deploys bekommt jeder Request eine Antwort von web oder Standby, ein
kaputtes Image scheitert schon als Standby, und ohne `STANDBY_PORT` greift der alte Rollback.

Ohne `STANDBY_PORT` verhält sich das Skript wie vorher (Container wird an Ort und Stelle ersetzt,
einige Sekunden 502 bzw. mit der neuen nginx-Datei 503). Während des Deploys laufen kurz zwei
Container der Seite, also etwa der doppelte Speicher der App für einige Sekunden.

### Standby-Port gehört nur diesem Stack

nginx schickt Besucher an den Standby-Port, sobald web nicht antwortet, auch außerhalb eines
Deploys. Lauscht dort etwas Fremdes, landen die Besucher bei einer fremden Seite. So wäre es mit
3012 gekommen, der schon zimmer-3d gehörte. Deshalb prüft `deploy-remote.sh` vor dem Start des
Standbys: Ein liegengebliebener eigener Standby (abgebrochener Deploy) wird entfernt, danach darf
kein Container den Port veröffentlichen und nichts auf `127.0.0.1:<STANDBY_PORT>` lauschen. Sonst
bricht der Deploy mit Exit 1 ab, nennt den Container samt Compose-Projekt oder den fremden
Prozess, und web bleibt unberührt. `pnpm test:deploy` prüft beide Fälle und den liegengebliebenen
Standby.

### Sauberes Beenden

Beim Stoppen (`docker stop`, Neuerstellen durch `compose up -d`, Entfernen des Standbys) schickt
Docker SIGTERM. Next nimmt dann keine neuen Verbindungen mehr an, beendet die laufenden Antworten,
auch gestreamte mit offenen Suspense-Löchern, und beendet sich mit 143. Neue Verbindungen werden
sofort abgelehnt, nginx weicht also auf den anderen Port aus. Zwei Einstellungen in
`compose.yaml` sichern das ab:

- `stop_grace_period: 30s`: Erst danach schickt Docker SIGKILL. Der Standard von 10 s schnitt im
  Versuch eine Antwort, die 14 s offen war, mitten im Stream ab (Status 200, HTML ohne Ende, curl
  Fehler 18). Next empfiehlt 10 bis 30 s.
- `init: true`: tini als PID 1 reicht SIGTERM an Node weiter. Node als PID 1 ignoriert das Signal,
  solange Next noch keinen Handler gesetzt hat (Start, kaputtes Image), und Docker wartete dann die
  volle Frist bis SIGKILL.

Darum braucht der Standby nach dem Wechsel keine feste Auslaufzeit mehr: Requests, die noch auf
ihm laufen, schließt er beim Entfernen selbst ab. `pnpm test:deploy` hält eine Antwort über einen
FIFO als Trainings-Cache länger als 10 s offen, stoppt den Container und erwartet die vollständige
Seite und Exit 143.

### Einrichtung (einmalig, Reihenfolge egal)

Erledigt mit HOME-108: Beide nginx-Dateien mit `upstream`, Failover und 503-Seite liegen auf
dem Server, `STANDBY_PORT` ist im Environment "beta" 3024 und in "production" 3022. Die
Schritte bleiben für einen Neuaufbau des Servers hier.

1. Ports prüfen, erwartet: keine Zeile.

   ```bash
   ssh contabo 'ss -ltnH "( sport = :3022 or sport = :3024 )"'
   ```

   Ist einer belegt, einen freien nehmen und ihn in der nginx-Datei, der Variable unten und
   diesem Abschnitt ersetzen.

2. nginx-Dateien einspielen. Gegenüber den Vorlagen aus Abschnitt 14 waren damals nur
   `upstream`, Failover und 503-Seite neu. Vorher mit
   `diff /etc/nginx/sites-available/yannikwuenker.de /tmp/yannikwuenker.de.conf` (und dem
   Gegenstück der Beta) prüfen, dass sonst nichts abweicht. Dann für beide Dateien:

   ```bash
   scp deploy/nginx/yannikwuenker.de.conf deploy/nginx/beta.yannikwuenker.de.conf contabo:/tmp/
   ssh -t contabo
   sudo cp -a /etc/nginx/sites-available/yannikwuenker.de ~/yannikwuenker.de.nginx.bak
   sudo cp -a /etc/nginx/sites-available/beta.yannikwuenker.de ~/beta.yannikwuenker.de.nginx.bak
   sudo install -m 644 /tmp/yannikwuenker.de.conf /etc/nginx/sites-available/yannikwuenker.de
   sudo install -m 644 /tmp/beta.yannikwuenker.de.conf /etc/nginx/sites-available/beta.yannikwuenker.de
   sudo nginx -t && sudo systemctl reload nginx
   ```

3. Variablen in den beiden GitHub-Environments (nicht auf Repo-Ebene, sonst teilen sich Beta und
   Produktion einen Port):

   ```bash
   gh variable set STANDBY_PORT --repo spockey4711/homepage --env beta --body 3024
   gh variable set STANDBY_PORT --repo spockey4711/homepage --env production --body 3022
   ```

4. Prüfen: Beim nächsten Beta-Deploy steht im Log des Schritts "Deploy" erst
   `... is healthy as standby on 127.0.0.1:3024.`, dann `... as web on 127.0.0.1:3014.`. Wer
   will, lässt währenddessen eine Schleife laufen:

   ```bash
   while sleep 0.2; do curl -s -o /dev/null -w '%{http_code}\n' https://beta.yannikwuenker.de/; done | uniq -c
   ```

Beim Weg ohne Actions (Abschnitt 11) `STANDBY_PORT=3022` zusammen mit `HOST_PORT=3002` mitgeben.
