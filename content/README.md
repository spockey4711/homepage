# Inhalte

Hier schreibt Yannik. Alles in eckigen Klammern ist ein Platzhalter und erscheint auf der
Seite gelb gestrichelt markiert, z.B. `[Intro, 1-2 Sätze, Yannik]`. Absatz überschreiben,
Klammern weg, fertig.

Texte, die ein Agent auf Yanniks Wunsch entworfen hat und die er noch abnehmen muss, stehen
mit Stelle, altem Platzhalter und Quellen in `ENTWURF.md` (erscheint nicht auf der Seite).

| Datei | Wo es erscheint |
|---|---|
| `seiten/intro.mdx` | Willkommensfenster, unter dem Namen |
| `seiten/ueber-mich.mdx` | Fenster `ueber-mich.txt` |
| `seiten/kontakt.mdx` | Kontaktfenster, Satz unter den Links |
| `seiten/hallo.mdx` | `/hallo` (Visitenkarte fürs Handy), Satz unter dem Namen |
| `projekte/<slug>.mdx` | Case Study unter `/projekte/<slug>`; `teaser` im Frontmatter steht im Arbeitsfenster |
| `seiten/blog.mdx` | Blog-Übersicht, Satz über der Liste |
| `blog/<slug>.mdx` | Ein Text unter `/blog/<slug>` (Dateiname = Adresse), in der Liste, im Feed |

## Blog

Neuer Text: Datei `blog/<slug>.mdx` anlegen, Kleinbuchstaben und Bindestriche im Namen.

```yaml
---
titel: Der Titel
beschreibung: Vorspann, 1-2 Sätze. Steht unter dem Titel, in der Liste und in Suchmaschinen.
datum: 2026-12-01
aktualisiert: 2026-12-03   # optional, nur bei echten Änderungen
farbe: coral               # coral, yellow, mint, blue, rose, sand, lilac
entwurf: true              # optional: erreichbar, aber nirgends gelistet
---
```

Im Text geht normales Markdown: `## Zwischenüberschrift`, Listen, `> Zitat`, `*kursiv*`,
`**fett**`, Tabellen, Code mit drei Backticks und Sprache (z.B. ` ```ts `), Fußnoten mit
`[^1]` im Text und `[^1]: Die Notiz.` am Ende (erscheinen als Randnotiz), `---` als Trenner.
Bilder: `![Beschreibung für Screenreader](name "Bildunterschrift")`, `name` aus
`src/content/blog.ts` (dort neue Bilder aus `assets/` eintragen). Alle Elemente zeigt
`blog/typografie.mdx` (Entwurf, unter `/blog/typografie`).

Fakten (Stack, Jahre, Links, Bilder) stehen nicht hier, sondern in `src/content/projects.ts`
und `src/content/profile.ts`. Schreibbögen mit Fragen und belegten Fakten liegen außerhalb des Repos.

Regeln, die `pnpm test` prüft: keine Gedankenstriche (Halbgeviert- oder Geviertstrich), nur der normale Bindestrich `-`; keine Emoji.
MDX-Besonderheit: `{` und `<` haben eine Bedeutung, im Text also vermeiden.
