// Impressum and Datenschutzerklärung. Source: Yannik's own texts from
// portfolio-garage/content/legal.ts (September 2026), adapted to what this site does:
// no 3D scene, self-hosted fonts, Cloudflare in front of the domain, the 2001 easter egg
// stores a few things in the visitor's browser, training data from Strava (section
// still a placeholder, docs/STRAVA.md). The Umami section is taken 1:1 from
// Portfolio2-public/content/legal.ts (July 2026): same self-hosted, cookieless Umami.
// Open points (hosting target, Cloudflare mode) are in docs/OFFENE-PUNKTE.md.
//
// Impressum under § 5 DDG and § 18 Abs. 2 MStV: the full postal address is required.

export interface LegalLink {
  label: string;
  href: string;
}

export interface LegalSection {
  heading: string;
  paragraphs?: readonly string[];
  /** Postal lines, rendered as one <address>. */
  address?: readonly string[];
  links?: readonly LegalLink[];
  items?: readonly string[];
}

export interface LegalPage {
  title: string;
  description: string;
  intro?: string;
  sections: readonly LegalSection[];
  updated: string;
}

export const legalEntity = {
  name: "Yannik Wünker",
  street: "Lövenicher Weg 2b",
  postalCode: "50933",
  city: "Köln",
  country: "Deutschland",
  email: "mail@yannikwuenker.de",
} as const;

const hostingProvider = {
  name: "Contabo GmbH",
  address: "Aschauer Straße 32a, 81549 München, Deutschland",
} as const;

const cdnProvider = {
  name: "Cloudflare, Inc.",
  address: "101 Townsend St., San Francisco, CA 94107, USA",
} as const;

const addressLines: readonly string[] = [
  legalEntity.name,
  legalEntity.street,
  `${legalEntity.postalCode} ${legalEntity.city}`,
  legalEntity.country,
];

const emailLink: LegalLink = { label: legalEntity.email, href: `mailto:${legalEntity.email}` };

export const imprint: LegalPage = {
  title: "Impressum",
  description: "Anbieterkennzeichnung nach § 5 DDG.",
  updated: "November 2026",
  sections: [
    { heading: "Angaben gemäß § 5 DDG", address: addressLines },
    {
      heading: "Kontakt",
      paragraphs: ["Am schnellsten erreichst du mich per E-Mail:"],
      links: [emailLink],
    },
    { heading: "Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV", address: addressLines },
    {
      heading: "Verbraucherstreitbeilegung",
      paragraphs: [
        "Ich bin nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
      ],
    },
    {
      heading: "Haftung für Inhalte",
      paragraphs: [
        "Die Inhalte dieser Website habe ich mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität übernehme ich trotzdem keine Gewähr. Für eigene Inhalte bin ich nach den allgemeinen Gesetzen verantwortlich; ich bin aber nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.",
      ],
    },
    {
      heading: "Haftung für Links",
      paragraphs: [
        "Diese Website verlinkt auf Seiten Dritter, auf deren Inhalte ich keinen Einfluss habe. Für diese Inhalte ist der jeweilige Anbieter verantwortlich, ich kann dafür keine Gewähr übernehmen. Werden mir Rechtsverletzungen bekannt, entferne ich den Link.",
      ],
    },
    {
      heading: "Urheberrecht",
      paragraphs: [
        "Texte, Bilder und der Code dieser Website unterliegen dem deutschen Urheberrecht. Beiträge Dritter sind als solche gekennzeichnet. Vervielfältigung, Bearbeitung, Verbreitung und jede Verwertung außerhalb der Grenzen des Urheberrechts brauchen meine schriftliche Zustimmung.",
      ],
    },
  ],
};

export const privacy: LegalPage = {
  title: "Datenschutzerklärung",
  description: "Wie diese Website mit personenbezogenen Daten umgeht (DSGVO).",
  intro:
    "Diese Website ist ein privates Portfolio. Ich verarbeite so wenige personenbezogene Daten wie möglich: das, was technisch nötig ist, um die Seite auszuliefern, und das, was du mir selbst per E-Mail schreibst.",
  updated: "November 2026",
  sections: [
    {
      heading: "Verantwortlicher",
      paragraphs: ["Verantwortlich für die Datenverarbeitung auf dieser Website ist:"],
      address: addressLines,
      links: [emailLink],
    },
    {
      heading: "Hosting und Server-Logfiles",
      paragraphs: [
        `Diese Website läuft auf einem Server der ${hostingProvider.name} (${hostingProvider.address}). Der Hoster verarbeitet die folgenden Logdaten in meinem Auftrag, dazu besteht ein Vertrag über die Auftragsverarbeitung nach Art. 28 DSGVO.`,
        "Bei jedem Aufruf schreibt der Webserver automatisch einen Eintrag in ein Logfile: die IP-Adresse des anfragenden Geräts, Datum und Uhrzeit, die aufgerufene Adresse, die zuvor besuchte Seite (Referrer) sowie Browser und Betriebssystem.",
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist der technisch fehlerfreie, sichere und stabile Betrieb der Website. Die Logs werden nicht mit anderen Daten zusammengeführt und gelöscht, sobald sie für diesen Zweck nicht mehr nötig sind.",
      ],
    },
    {
      heading: "Cloudflare",
      paragraphs: [
        `Die Domain dieser Website läuft über ${cdnProvider.name} (${cdnProvider.address}). Cloudflare beantwortet die DNS-Anfragen und leitet die Aufrufe als Netzwerkdienst an meinen Server weiter. Dabei verarbeitet Cloudflare technisch notwendige Verbindungsdaten wie deine IP-Adresse, Datum und Uhrzeit, die aufgerufene Adresse sowie Browser und Betriebssystem, um die Seite auszuliefern und vor Angriffen zu schützen.`,
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist eine sichere und zuverlässige Auslieferung der Website. Cloudflare verarbeitet die Daten in meinem Auftrag nach Art. 28 DSGVO. Eine Übermittlung in die USA ist möglich; Cloudflare ist unter dem EU-US Data Privacy Framework zertifiziert, damit liegt ein Angemessenheitsbeschluss der EU-Kommission vor (Art. 45 DSGVO).",
      ],
    },
    {
      heading: "Verschlüsselung",
      paragraphs: [
        "Die Verbindung zu dieser Website ist per TLS verschlüsselt, erkennbar am Schloss in der Adresszeile und am Präfix https://. Was du an die Seite überträgst, können Dritte unterwegs nicht mitlesen.",
      ],
    },
    {
      heading: "Schriftarten",
      paragraphs: [
        "Die Schriftarten liegen auf meinem eigenen Server und werden von dort ausgeliefert. Beim Laden entsteht keine Verbindung zu Servern Dritter, etwa zu Google Fonts.",
      ],
    },
    {
      heading: "Cookies und lokale Speicherung",
      paragraphs: [
        "Diese Website setzt keine Cookies. Es gibt kein Fehlertracking und keine Einbindung von Diensten Dritter im Browser.",
        "Die Uhrzeit und die Tageszeit der Seite rechnet dein Browser selbst aus der Kölner Ortszeit aus; dabei wird nichts gespeichert oder übertragen.",
        "Nur die Seite /2001 (die Homepage im Stil von 2001) legt auf deinen Wunsch hin ein paar Einträge im lokalen Speicher deines Browsers ab: ob die Effekte an oder aus sind, einen lokalen Besuchszähler und Einträge, die du selbst ins Gästebuch schreibst. Diese Daten verlassen deinen Browser nie und werden nicht an mich übertragen. Du kannst sie jederzeit über die Einstellungen deines Browsers löschen.",
      ],
    },
    {
      // Placeholder until Yannik words it (docs/OFFENE-PUNKTE.md): adapted from
      // portfolio-garage/content/legal.ts, "Trainingsdaten aus Strava". Not 1:1,
      // because the garage text names the bike computer and fuelivo.de.
      heading: "Trainingsdaten aus Strava",
      paragraphs: [
        "[Platzhalter, Yannik formuliert. Vorlage aus der Garage, angepasst: Der Systemmonitor auf der Startseite und die Anzeige \"Last\" in der Menüleiste zeigen meine eigenen Trainingsdaten. Sie kommen über die Strava-API auf meinen Server und werden dort zwischengespeichert. Öffentlich sind nur Sportart, Trainingslast, Dauer und Distanz sowie der Tag und eine grobe Tageszeit; keine Herzfrequenz, keine Namen von Einheiten, keine Orte. Als privat markierte Einheiten bleiben außen vor. Solange keine Daten vorliegen, stehen dort Beispielwerte.]",
        "[Platzhalter, aus der Garage übernommen ohne fuelivo.de: Dein Browser lädt diese Daten ausschließlich von dieser Website. Er baut keine Verbindung zu Strava auf, und es werden keine Daten über dich dorthin übertragen.]",
      ],
    },
    {
      heading: "Kontakt per E-Mail",
      paragraphs: [
        "Wenn du mir eine E-Mail schreibst, verarbeite ich deine Angaben (E-Mail-Adresse, Name und den Inhalt deiner Nachricht) nur, um deine Anfrage zu beantworten.",
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, wenn deine Anfrage der Anbahnung oder Erfüllung eines Vertrags dient, sonst Art. 6 Abs. 1 lit. f DSGVO aufgrund meines berechtigten Interesses an der Beantwortung. Ich speichere die Daten, bis deine Anfrage abschließend bearbeitet ist und keine gesetzlichen Aufbewahrungspflichten entgegenstehen; danach lösche ich sie.",
      ],
    },
    {
      heading: "Externe Links",
      paragraphs: [
        "Diese Website verlinkt auf externe Seiten und Profile, zum Beispiel GitHub, LinkedIn, fuelivo.de und aurelian.yannikwuenker.de. Das sind einfache Links: Solange du sie nicht anklickst, werden keine Daten an diese Anbieter übertragen. Folgst du einem Link, gelten die Datenschutzbestimmungen des jeweiligen Anbieters, auf dessen Verarbeitung ich keinen Einfluss habe.",
      ],
    },
    {
      heading: "Webanalyse mit Umami",
      paragraphs: [
        "Um zu verstehen, wie diese Website genutzt wird, setze ich das datenschutzfreundliche Analysewerkzeug Umami ein. Umami läuft selbst gehostet auf meinem eigenen Server (dieselbe Contabo-Infrastruktur wie die Website); es werden keine Analysedaten an Dritte übertragen.",
        "Umami arbeitet ohne Cookies und ohne geräte- oder websiteübergreifende Wiedererkennung. Deine IP-Adresse wird nicht dauerhaft gespeichert: Aus technischen Angaben der Anfrage wird lediglich ein nicht umkehrbarer, täglich wechselnder Hash gebildet, um Besuche grob zu unterscheiden; ein Rückschluss auf deine Person ist damit nicht möglich. Erhoben werden ausschließlich zusammengefasste, anonyme Kennzahlen wie die aufgerufene Seite, die verweisende Seite, die ungefähre Herkunftsregion (Land) sowie Geräte- und Browsertyp.",
        "Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt in der bedarfsgerechten Gestaltung und stetigen Verbesserung dieser Website. Da keine Cookies gesetzt und keine dich identifizierenden personenbezogenen Daten gespeichert werden, ist hierfür keine Einwilligung erforderlich. Eine automatisierte Entscheidungsfindung einschließlich Profiling im Sinne von Art. 22 DSGVO findet nicht statt; deinem berechtigten Widerspruch nach Art. 21 DSGVO komme ich jederzeit nach.",
      ],
    },
    {
      heading: "Deine Rechte",
      paragraphs: ["Im Rahmen der gesetzlichen Vorgaben stehen dir jederzeit diese Rechte zu:"],
      items: [
        "Auskunft über die zu deiner Person gespeicherten Daten (Art. 15 DSGVO)",
        "Berichtigung unrichtiger Daten (Art. 16 DSGVO)",
        "Löschung deiner Daten (Art. 17 DSGVO)",
        "Einschränkung der Verarbeitung (Art. 18 DSGVO)",
        "Datenübertragbarkeit (Art. 20 DSGVO)",
        "Widerspruch gegen die Verarbeitung (Art. 21 DSGVO)",
        "Widerruf einer erteilten Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO)",
      ],
    },
    {
      heading: "Beschwerderecht bei der Aufsichtsbehörde",
      paragraphs: [
        "Unabhängig davon kannst du dich nach Art. 77 DSGVO bei einer Datenschutz-Aufsichtsbehörde beschweren, wenn du der Ansicht bist, dass die Verarbeitung deiner Daten gegen die DSGVO verstößt. Für meinen Wohnsitz zuständig ist die Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW).",
      ],
    },
    {
      heading: "Änderungen",
      paragraphs: [
        "Ich passe diese Datenschutzerklärung an, sobald Änderungen der Website oder der Rechtslage es erfordern. Es gilt die hier veröffentlichte Fassung.",
      ],
    },
  ],
};
