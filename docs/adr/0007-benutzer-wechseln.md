# 0007 Benutzer wechseln: Rollen in der URL, vorgerendert pro Rolle

Status: angenommen, 2026-11-30

## Kontext

Im Systemmenü gibt es "Benutzer wechseln": ein Anmeldebildschirm im ywOS-Look, auf dem
man statt eines Passworts eine Rolle wählt (Neugierig, Recruiting, Studium, Hockey). Jede
Rolle ordnet die Startseite anders an. Die Wahl steht nur in der URL (`/?als=recruiting`),
damit Yannik gezielte Links verschicken kann, und wird nie gespeichert (kein Cookie, kein
Web Storage). Bedingungen: Die Startseite bleibt eine statische Hülle (ADR 0006), die Rolle
greift ohne Aufblitzen und ohne Layout Shift, mobil funktionieren dieselben Links.

## Entscheidung

- **Eine vorgerenderte Seite pro Rolle.** `src/app/als/[rolle]/page.tsx` rendert mit
  `generateStaticParams` je Rolle dieselben Desktops wie `/`, nur in anderer Reihenfolge
  (`Desktops`, `src/components/desktop/Desktops.tsx`). Ein `beforeFiles`-Rewrite in
  `next.config.ts` liefert für `/` mit `?als=<id>` die Seite `/als/<id>` aus, die Adresse
  bleibt `/?als=<id>`. Niemand liest `searchParams`, jede Variante ist eine statische
  Hülle mit denselben dynamischen Löchern wie `/`.
- **Rollen als typisierte Daten** in `src/content/rollen.ts`: Name, kurzes neutrales
  Stichwort, Platzhalter-Satz für Yannik, Farbe, Reihenfolge der Desktops nach "Home",
  Reihenfolge der Projektfenster auf "Arbeit" und Finder-Einträge, die nach oben rücken.
  Keine verstreuten Bedingungen: Komponenten bekommen die Rolle und sortieren nach ihr.
- **Neugierig ist der Standard** und hat keine eigene Seite: `/` ohne `als` sieht aus wie
  vorher, ein unbekannter Wert ebenso (kein Rewrite).
- **Arbeit nach Position statt nach Projekt.** Die Fenster liegen in Plätzen `slot-lead`,
  `slot-2` bis `slot-4` (`desktop/shell.css`), das erste Projekt einer Rolle bekommt den
  großen Platz. `FeaturedProject.initialZ` und `.layout` entfallen, die Stapelfolge folgt
  der Position.
- **Anmeldebildschirm** `UserSwitch` als Programm (`openApp("benutzer")`): natives
  modales `<dialog>` (Fokusfalle, inerter Hintergrund, Escape), Fokus auf der aktuellen
  Rolle, Fokus beim Schließen zurück auf den Auslöser. Am Desktop aus dem Systemmenü,
  mobil als Programm in "Wohin?" mit History-Layer (Zurück schließt ihn).
- **Jede Rolle ist ein normaler Link** (`roleHref`), andere Parameter wie `?zeit=` bleiben
  erhalten. Der Wechsel lädt die Seite neu, wie eine frische Anmeldung: die
  Fensteranordnung beginnt von vorn, und die verlassene Rolle bleibt nicht per
  `<Activity>` versteckt im DOM.
- Die Rollen-Seiten tragen `noindex`, kanonisch bleibt `/` (aus dem Layout).

## Verworfene Wege

- **Kleines Skript vor dem ersten Paint, das per Attribut auf `<html>` und CSS (`order`)
  umsortiert.** Kein Aufblitzen, aber die DOM-Reihenfolge bliebe die alte: Tab-Reihenfolge
  und Screenreader liefen gegen die sichtbare Ordnung (WCAG 1.3.2, 2.4.3). Ohne JavaScript
  griffe die Rolle nicht, und Fensterstapel und Finder-Reihenfolge ließen sich so nicht
  sauber abbilden.
- **DOM vor der Hydration per Skript umhängen.** React würde beim Hydrieren auf einen
  anderen Baum treffen (Hydration-Fehler, Neurendern der Seite).
- **`searchParams` in der Seite lesen.** Macht `/` unter Cache Components zur
  Laufzeit-Seite, gegen ADR 0006.
- **Clientseitig nach der Hydration umsortieren.** Sichtbarer Sprung nach dem ersten
  Paint.
- **`proxy.ts` statt Rewrite in `next.config.ts`.** Ginge auch, kostet aber einen
  Proxy-Lauf pro Anfrage; die deklarative Regel mit `has` reicht.

## Folgen

- Pro weitere Rolle eine vorgerenderte Seite mehr im Build (heute drei), Kosten gering.
- Ein Link aus einer Unterseite zurück auf `/` (Zurück-Pille, Rechtliches) führt zur
  Standardrolle. Die Rolle steht bewusst nur in der URL.
- Neue Rolle: Eintrag in `ROLE_IDS` und `roles`, der Rewrite und die Seite folgen daraus.

## Test

`tests/unit/rollen.test.ts` (Daten, URL, Rewrite-Regel), `tests/e2e/benutzer.spec.ts`
(Reihenfolge im Server-HTML, jede Rolle auf Desktop und mobil, Dialog mit Tastatur,
Escape, Zurück, axe Tag und Nacht, nichts gespeichert).
