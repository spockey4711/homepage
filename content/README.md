# Inhalte

Hier schreibt Yannik. Alles in eckigen Klammern ist ein Platzhalter und erscheint auf der
Seite gelb gestrichelt markiert, z.B. `[Intro, 1-2 Sätze, Yannik]`. Absatz überschreiben,
Klammern weg, fertig.

| Datei | Wo es erscheint |
|---|---|
| `seiten/intro.mdx` | Willkommensfenster, unter dem Namen |
| `seiten/ueber-mich.mdx` | Fenster `ueber-mich.txt` |
| `seiten/kontakt.mdx` | Kontaktfenster, Satz unter den Links |
| `seiten/hallo.mdx` | `/hallo` (Visitenkarte fürs Handy), Satz unter dem Namen |
| `projekte/<slug>.mdx` | Case Study unter `/projekte/<slug>`; `teaser` im Frontmatter steht im Arbeitsfenster |

Fakten (Stack, Jahre, Links, Bilder) stehen nicht hier, sondern in `src/content/projects.ts`
und `src/content/profile.ts`. Schreibbögen mit Fragen und belegten Fakten liegen außerhalb des Repos.

Regeln, die `pnpm test` prüft: keine Gedankenstriche (Halbgeviert- oder Geviertstrich), nur der normale Bindestrich `-`; keine Emoji.
MDX-Besonderheit: `{` und `<` haben eine Bedeutung, im Text also vermeiden.
