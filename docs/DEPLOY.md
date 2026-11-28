# Deploy-Runbook

Ziel: ywOS ersetzt die heutige Seite (Portfolio2-public) auf `yannikwuenker.de`. Das Muster
ist das der Garage: GitHub Actions baut das Image, schiebt es nach GHCR und deployt per SSH.
Auf dem Server wird nichts gebaut.

```
push auf main ─▶ Gate (check:env, lint, typecheck, unit, build, Playwright)
              ─▶ Image ghcr.io/spockey4711/homepage:sha-<7> und :latest
              ─▶ Deploy (Environment "production"): scp compose.yaml + deploy-remote.sh,
                 dann IMAGE_TAG=sha-<7> HOST_PORT=<vars.HOST_PORT> bash deploy-remote.sh
```

| Datei                                | Zweck                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `Dockerfile`                         | Node 24 Alpine, Next standalone, User `homepage`, Healthcheck auf `/`, `/data` für Strava       |
| `compose.yaml`                       | `127.0.0.1:${HOST_PORT}:3000`, optionale `.env`, Volume `data:/data`, `restart: unless-stopped` |
| `deploy/deploy-remote.sh`            | pull, `up -d`, bis 90 s auf healthy warten, sonst automatischer Rollback auf `.deployed-tag`    |
| `deploy/nginx/yannikwuenker.de.conf` | Apex und www, Proxy auf 3002, Cloudflare-Real-IP, HSTS, Cache-Regeln                            |
| `.github/workflows/ci.yml`           | Gate, Image, Deploy (nur `main` und `workflow_dispatch`)                                        |

Konventionen in diesem Runbook: `ssh contabo` ist dein SSH-Alias für den VPS. Befehle mit
`sudo` brauchen dein Passwort. Werte von Secrets werden nie ausgegeben; wo ein Befehl eine
Datei liest, steht der Pfad als Platzhalter in `<...>`.

Port-Plan: Vorschau zuerst auf **3014** (vorher prüfen, siehe 3.1), nach dem Umschalten auf
**3002**, den Port von Portfolio2-public. Der nginx-Block des Apex zeigt schon heute auf 3002,
daher braucht das Umschalten keine nginx-Änderung.

## 0. Voraussetzungen

- Der Stand, der live gehen soll, liegt auf `main`. Heute ist `main` noch der Recherche-Stand;
  die App liegt auf `feat/mobil-oberflaeche` und diesem Branch `feat/deploy`. Erst mergen, dann
  pushen, sonst deployt die Pipeline den falschen Stand.
- `pnpm check` ist lokal grün.

## 1. GitHub-Repo anlegen

### Entscheidung: privat oder öffentlich

|                     | privat                                                                                                                                 | öffentlich                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inhalt              | unkritisch                                                                                                                             | **Blocker:** `docs/research/`, `docs/STRUKTUR.md` und `docs/case-studies/ueber-mich.md` nennen das NDA-Capstone-Projekt beim Namen, die Git-Historie ebenfalls (Commits `e563917`, `f7044e7`, `4b76033`). `docs/research/05-github-und-server.md` listet private Subdomains, Ports und Audit-Befunde. Vor einem öffentlichen Repo: diese Dateien entfernen und die Historie neu aufsetzen (frischer Root-Commit) |
| GHCR-Paket          | privat, Server braucht `docker login ghcr.io` (ist für portfolio-public vermutlich schon da, siehe 3.2)                                | kann öffentlich gestellt werden, dann ohne Login                                                                                                                                                                                                                                                                                                                                                                 |
| Environment-Secrets | nur mit GitHub Pro (Student Pack) oder Team. Ohne: Secrets und Variablen auf Repo-Ebene setzen, der Workflow liest beide Ebenen gleich | immer verfügbar                                                                                                                                                                                                                                                                                                                                                                                                  |
| Actions-Minuten     | 2000 min/Monat frei, ein Lauf mit Playwright braucht grob 10 min                                                                       | unbegrenzt                                                                                                                                                                                                                                                                                                                                                                                                       |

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

### 4.2 Optional: Vorschau-Subdomain für Tests auf dem Handy

Nur wenn der Tunnel nicht reicht. In Cloudflare einen A-Record `neu` auf die Server-IP anlegen
("DNS only" wie die anderen Subdomains), dann auf dem Server:

```bash
ssh contabo
sudo htpasswd -c /etc/nginx/.htpasswd-neu yannik
sudo tee /etc/nginx/sites-available/neu.yannikwuenker.de >/dev/null <<'EOF'
server {
    server_name neu.yannikwuenker.de;
    add_header X-Robots-Tag "noindex, nofollow" always;
    auth_basic "Vorschau";
    auth_basic_user_file /etc/nginx/.htpasswd-neu;
    location / {
        proxy_pass http://127.0.0.1:3014;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    listen 80;
    listen [::]:80;
}
EOF
sudo ln -s /etc/nginx/sites-available/neu.yannikwuenker.de /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d neu.yannikwuenker.de --redirect
```

Nach dem Umschalten wieder entfernen (Datei in `sites-enabled` löschen, `nginx -t`, reload,
`sudo certbot delete --cert-name neu.yannikwuenker.de`, DNS-Record löschen).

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
IMAGE_TAG=$(cat .deployed-tag) HOST_PORT=3002 bash deploy-remote.sh
exit
```

Lokal, damit künftige Deploys auf 3002 landen:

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

Die heutige Datei funktioniert mit 3002 weiter. Die Vorlage bringt Cloudflare-Real-IP, HSTS,
einen kurzen HTML-Cache (Next schickt sonst `s-maxage=31536000`) und den langen Cache für
`/_next/static`. Vorher die Zertifikatspfade abgleichen:

```bash
scp deploy/nginx/yannikwuenker.de.conf contabo:/tmp/yannikwuenker.de.conf
ssh contabo
sudo certbot certificates 2>/dev/null | grep -A4 'Certificate Name: yannikwuenker.de'
grep -n 'ssl_\|server_name\|real_ip\|proxy_pass' /etc/nginx/sites-available/yannikwuenker.de
grep -rn 'real_ip_header\|set_real_ip_from' /etc/nginx/nginx.conf /etc/nginx/conf.d/ || true
diff /etc/nginx/sites-available/yannikwuenker.de /tmp/yannikwuenker.de.conf
```

Abweichungen anpassen, bevor die Datei ersetzt wird:

- Deckt das Zertifikat `www` nicht ab, den `www`-Block auf 443 weglassen (Cloudflare leitet
  heute schon um).
- Liegt das Zertifikat unter anderem Namen oder ist es ein Cloudflare-Origin-Zertifikat, die
  vier `ssl_`-Zeilen aus der alten Datei übernehmen.
- Setzt `nginx.conf` die Cloudflare-Real-IP schon global, die `set_real_ip_from`-Zeilen weglassen.

Dann:

```bash
sudo cp -a /etc/nginx/sites-available/yannikwuenker.de ~/yannikwuenker.de.nginx.bak
sudo install -m 644 /tmp/yannikwuenker.de.conf /etc/nginx/sites-available/yannikwuenker.de
sudo nginx -t && sudo systemctl reload nginx
```

Bei Fehler in `nginx -t`: `sudo cp -a ~/yannikwuenker.de.nginx.bak /etc/nginx/sites-available/yannikwuenker.de`.

## 7. Rollback

### Auf einen älteren Homepage-Stand

Automatisch: `deploy-remote.sh` startet bei einem fehlgeschlagenen Deploy den Tag aus
`.deployed-tag` neu und der Workflow-Lauf wird rot. Von Hand:

```bash
ssh contabo 'cd /opt/containers/homepage && IMAGE_TAG=sha-<7> HOST_PORT=3002 bash deploy-remote.sh'
```

Tags: `docker images ghcr.io/spockey4711/homepage` auf dem Server oder die Paketseite auf GitHub.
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
Dazu gehört auch die Frage, was mit `portfolio.yannikwuenker.de` (Preview auf 3000) passiert.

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
Namen fehl (etwa das abgelaufene `fueling.yannikwuenker.de`), blockiert das den Timer nicht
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
  ausrichten (docs/research/05-github-und-server.md, Abschnitt 3).
- Die curl-Karte bekommt später einen eigenen `location = /`-Block mit `Vary: Accept, User-Agent`
  (Kommentar in `deploy/nginx/yannikwuenker.de.conf`).
