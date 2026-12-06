# Entscheidungen

Was hier steht, ist entschieden. Neue Einträge kommen mit Datum unten dazu; bestehende werden nie geändert. Ersetzt ein Eintrag einen älteren, nennt er ihn.

## Geltende Grundsätze

- Plattform, Anmeldung, Betrieb: 03.12.2026, Punkte 1–4 und „Technik“.
- Arbeitsregeln: 03.12.2026, „Arbeitsweise“.
- Hosting, Datenbanken, Veröffentlichen: 03.12.2026, „Betrieb (#2, #21)“.

## 2026-12-03 Vorklärung des Projekts

Vorklärung mit Sebastian nach dem Skill `grill-me`, für das ganze Projekt statt für ein einzelnes Issue, weil das Repo noch leer war. Ergebnis: `docs/anforderungen.md`.

### Protokoll

| Nr. | Frage | Antwort |
|---|---|---|
| 1 | Bis wann muss eine erste Version laufen? | Urlaub beginnt 05.03.2027; fertig spätestens zwei Wochen vorher, also 19.02.2027. |
| 2 | Native iOS-App oder Web-App? | 99 € im Jahr für das Apple-Entwicklerkonto sind zu viel für ein Spaßprojekt. **Erst Web-App (PWA), später vielleicht nativ.** |
| 3 | Anmeldung? | Link per Mail. Ein eigener Keycloak wäre zu viel Betrieb; den des Verbands für ein privates Spiel zu nutzen, kommt nicht in Frage. |
| 4 | Wo läuft die App? | Darf etwas kosten (siehe 5). |
| 5 | Wie viel? | Kostenlose Dienste; nur im Urlaubsmonat bei Bedarf die bezahlte Stufe (rund 25 $). |
| 6 | Spielmodus? | Jeder hat ein eigenes Brett. Gemeinsames Brett und Teams als spätere Ausbaustufen. |
| 7 | Gewinnen? | Erste volle Reihe gewinnt, danach weiterspielen mit Rangliste. Wählbare Gewinnregel später. |
| 8 | Spielende? | Optionales Enddatum, Ersteller kann jederzeit beenden; Rangliste: Bingos, erledigte Felder, wer schneller war. |
| 9 | Größen? | 3×3 bis 7×7. |
| 10 | Freifeld? | Zuschaltbar bei ungerader Größe, Standard aus. |
| 11 | Anordnung? | Zufällig je Mitspieler, abschaltbar. |
| 12 | Wo wird der Nachweis eingestellt? | Je Feld, mit Voreinstellung fürs Brett. |
| 13 | Bestätigung durch Mitspieler? | Ein beliebiger anderer Mitspieler reicht; nach Ablehnung ist das Feld wieder offen. |
| 14 | Zählen Foto und Video sofort? | Ja, sofort; Verlauf für alle Mitspieler. |
| 15 | Anfechten (Nachfrage zu 14)? | Nice-to-have, später. |
| 16 | Videolänge und Aufbewahrung? | Höchstens 30 s, verkleinert; Löschung 30 Tage nach Spielende, vorher herunterladbar. |
| 17 | Einladen? | Link teilen; Ersteller kann Mitspieler entfernen und den Link erneuern. |
| 18 | Ersteller? | Spielt mit; nach dem Start nur noch Textkorrekturen; Brett als Vorlage kopierbar. |
| 19 | Ohne Netz, Benachrichtigungen? | Offline-Zwischenspeicher in der ersten Version; Benachrichtigungen, wenn Zeit bleibt. |
| 20 | Arbeitsregeln? | Schlanke Fassung der Regeln aus `sebivtt/dpv-participant-management` (unten). |

Von der KI ergänzt und von Sebastian mit der Zusammenfassung bestätigt: Anzeigename beim ersten Anmelden, Mail-Adresse nur für die Person selbst sichtbar; eigener Mailversand für die Anmelde-Links; bei 30-Sekunden-Videos wird der kostenlose Speicher eher knapp.

### Technik

Technische Entscheidungen der KI, begründet. Mengen und Grenzen der Dienste sind der Stand vom Dezember 2026 und werden beim Einrichten nachgeprüft.

1. **Web-App als PWA** mit React, TypeScript und Vite. Verbreitet und gut gepflegt, und die KI kann es gut testen. Ein Service Worker (ein Hintergrundteil der Web-App) macht sie installierbar und offline nutzbar.
2. **Supabase** für Anmeldung (Mail-Link), Datenbank (Postgres) und Speicher für Beweise, Region EU. Kostenlose Stufe: rund 1 GB Speicher, 50 MB je Datei, und das Projekt schläft nach einer Woche ohne Nutzung ein. **Rechte prüft die Datenbank selbst** (Row Level Security), weil die App direkt mit der Datenbank spricht; eine Prüfung nur in der Oberfläche wäre umgehbar.
3. **Mailversand über einen eigenen Dienst** (SMTP), weil der eingebaute Versand von Supabase nur sehr wenige Mails erlaubt. Welcher Dienst, klärt das Issue zum Betrieb.
4. **Hosting der Seite** bei einem kostenlosen Anbieter mit Vorschau-Adresse je Zweig (z. B. Cloudflare Pages). Welcher genau, klärt das Issue zum Betrieb.
5. **Tests:** Vitest für Spielregeln (Bingo, Rangliste), Tests gegen eine lokale Supabase für die Zugriffsregeln, Playwright mit WebKit in iPhone-Größe für Rauchtests.
6. **Videos** werden in der App mit begrenzter Auflösung und Datenrate aufgenommen, damit sie klein bleiben; das Verkleinern fertiger Videos im Browser ist auf dem iPhone schwer und unsicher. Ob und wie Videos aus der Fotomediathek gehen, klärt das Issue dazu.
7. **Ohne Netz:** Beweise warten in einer Warteschlange auf dem Handy. Safari auf dem iPhone lädt nicht im Hintergrund hoch; das Hochladen läuft, sobald die App wieder offen ist und Netz hat. Das klärt das Issue dazu mit Sebastian.

### Arbeitsweise

Übernommen aus `sebivtt/dpv-participant-management`, verschlankt: Zusammenarbeit mit Sebastian, „Ein Ort je Angabe“, Issues nach Vorlage (`issue-anlegen`), Klärung mit `grill-me` und Label `geklärt`, Szenarien vor Tests, ein Issue = ein Pull Request mit verständlicher Beschreibung, eine unabhängige Prüfung, die Sperren (kein Push auf `main`, kein Übernehmen durch die KI) und die Vorschau.

Bewusst weggelassen: Phasen und Steuerungssession (stattdessen der Meilenstein „Skiurlaub 2027“), Rechtematrix-Kennungen (stattdessen Tests je Zugriffsregel), Zielbild-Pflicht, Leistungstest, externes Review, die Prüfung „PR-Angaben“.

## 2026-12-03 Technisches Grundgerüst (#1)

Technische Entscheidungen der KI beim Grundgerüst, ergänzend zu 2026-12-03, „Technik“.

1. **TypeScript 6 statt 7:** Der Linter (typescript-eslint) unterstützt TypeScript 7 noch nicht. Wechsel, sobald er es tut.
2. **Service Worker von Hand** (`public/sw.js`) statt eines Zusatzpakets: Für „installierbar“ reichen wenige Zeilen. Den Zwischenspeicher für das Arbeiten ohne Netz plant #11; ob dafür ein Paket sinnvoll ist, entscheidet sich dort.
3. **Symbole aus einer Vorlage:** `public/icon.svg` ist die einzige Zeichnung; die PNG-Größen erzeugt `npm run icons` mit dem WebKit aus Playwright, ohne zusätzliches Grafikpaket.
4. **Prüfung der Zugriffsregeln** über einen Test, der in der lokalen Datenbank jede Tabelle im Schema `public` ohne eingeschaltete Row Level Security meldet. Die Datenbank-Schnittstelle der App erreicht `public` und `graphql_public`; im zweiten liegt nur der GraphQL-Zugang von Supabase, und unsere Migrationen dürfen dort keine Tabellen anlegen. Views prüft der Test nicht; wer eine View anlegt, regelt ihre Rechte im selben Pull Request.
5. **Lokale Supabase ohne Nebendienste** (`npm run db:start`): Verwaltungsoberfläche, Bildverkleinerung, Edge Functions, Protokolle und Mail-Postfach bleiben aus, damit Start und Prüfungen schneller laufen. Ein Issue, das einen davon braucht, schaltet ihn zu.

## 2026-12-03 Betrieb (#2, #21)

Klärung des Betriebs mit Sebastian im Sammel-Issue #2 (Protokoll dort, Kurzform nach `grill-me`); umgesetzt in #21. Ergänzt 2026-12-03, „Technik“, Nr. 3 und 4, die das Issue zum Betrieb offen gelassen hatten. Wo was läuft: `docs/betrieb.md`.

### Von Sebastian entschieden

1. **Hosting bei Cloudflare:** kostenlos, kaum Grenzen, Vorschau je Pull Request (F2).
2. **Eigene Internet-Adresse** statt einer kostenlosen Adresse des Hosters: `scpisteundprosecco.de` für den „Ski Club Piste&Prosecco“, gekauft bei INWX am 03.12.2026, verwaltet kostenlos bei Cloudflare; Bingo unter `bingo.scpisteundprosecco.de`, die Hauptadresse bleibt für die Vereinsseite (#24) frei (F3–F5).
3. **Datenbankänderungen automatisch:** beim Pull Request in die Testdatenbank, beim Übernehmen in die echte Datenbank, danach die App; im Urlaub eine Ruhephase, in der nur Fehlerbehebungen übernommen werden (F6).
4. **Datensicherung** nächtlich, ohne Fotos und Videos, nicht öffentlich bei Cloudflare, Löschung nach 30 Tagen; umgesetzt in #23 (F7).
5. **NFA-02** angepasst: Die eigene Adresse kostet ca. 5–7 € im Jahr (Zustimmung 03.12.2026).

### Von der KI entschieden (technisch)

1. **Mailversand über Resend**, Absender `Bingo <bingo@scpisteundprosecco.de>`; umgesetzt in #22.
2. **Cloudflare Workers mit statischen Dateien statt Cloudflare Pages:** Cloudflare richtet seine Anleitungen für neue Projekte auf Workers aus und führt Umzüge von Pages dorthin. Die App ist eine reine Sammlung von Dateien; der Worker liefert sie aus, ohne eigenes Programm (`wrangler.jsonc`).
3. **Vorschau über eine Version mit Vorschau-Namen** (`wrangler versions upload --preview-alias pr-<nummer>`) statt der neueren „Worker Previews“: Diese sind im Dezember 2026 noch im offenen Test (Beta). Wechsel, sobald sie fertig sind.
4. **Hochladen und Veröffentlichen aus GitHub** statt Cloudflares eigener Anbindung an GitHub: So läuft die Datenbankänderung sicher vor der App, und veröffentlicht wird nur ein Stand mit grünen Prüfungen.
5. **Zwei Umgebungen bei GitHub** (`preview`, `production`); `production` nur für `main`. Die Datenbankänderungen laufen über die Verbindungsadresse der jeweiligen Datenbank statt über einen persönlichen Supabase-Zugangsschlüssel, denn der würde für beide Projekte gelten. So kann eine Vorschau die echte Datenbank technisch nicht erreichen. Ebenso zwei Cloudflare-Tokens: der für Vorschauen ohne Rechte an der Adresse `scpisteundprosecco.de` (nach der unabhängigen Prüfung von #21).
6. **Datenbank zuerst, dann App:** Scheitert das Veröffentlichen dazwischen, läuft die alte App mit der neuen Datenbank. Jede Migration muss deshalb auch mit der bisherigen App funktionieren (z. B. Spalte erst hinzufügen, erst später entfernen). Eine schon hochgeladene Migration wird auch in einem offenen Pull Request nicht mehr geändert, sondern durch eine neue ergänzt, weil die Testdatenbank sie sonst nicht neu einspielt.
7. **Zwei Supabase-Organisationen** (`SCPP`, `SCPP Test`): Die bezahlte Stufe gilt je Organisation; so kostet sie im Urlaub nur für die echte Datenbank.
8. **Neues Paket `wrangler`** (Werkzeug von Cloudflare zum Hochladen, MIT/Apache-2.0, von Cloudflare gepflegt), fest in `package-lock.json`, damit GitHub und die KI dieselbe Fassung nutzen. Es bringt über `miniflare` eine Fassung von `ws` mit bekannter Sicherheitslücke mit; `overrides` in `package.json` hebt `ws` auf die behobene Fassung 8.23.0. Entfernen, sobald `wrangler` selbst eine behobene Fassung mitbringt.

## 2026-12-04 Mailversand (#22)

Umsetzung von 2026-12-03, „Betrieb“, „Von der KI entschieden“, Nr. 1. Einrichten, Grenzen und Einstellungen: `docs/betrieb.md`.

### Von Sebastian entschieden

1. **Resend trotz Protokoll in den USA:** Resend verschickt aus Irland, speichert die Liste der verschickten Mails mit den Empfänger-Adressen aber 30 Tage in den USA. Sebastian nimmt das für NFA-03 hin; Spieldaten und Beweise bleiben in Frankfurt (Frage im Chat vom 04.12.2026, Antwort im Issue #22). Die Alternative Brevo (Daten in der EU) wäre aufwendiger einzurichten gewesen.

### Von der KI entschieden (technisch)

1. **Region Irland** bei Resend, damit die Mails möglichst aus der EU abgehen. Ob jede Mail tatsächlich von dort verschickt wird, ist nicht nachgeprüft (die Absenderprüfung von Resend nennt auch Adressen in den USA); da Sebastian das Protokoll in den USA ohnehin hingenommen hat, ändert das nichts an seiner Entscheidung.
2. **Ein Resend-Konto für beide Supabase-Projekte, aber zwei Schlüssel** (`bingo`, `bingo-test`), die nur Mails von `scpisteundprosecco.de` verschicken dürfen. So lässt sich der Testschlüssel austauschen, ohne die echte App zu berühren, und ein verlorener Schlüssel kann nichts anderes.
3. **Absender auf der Hauptadresse** `bingo@scpisteundprosecco.de`; Resend nutzt dafür nur `send.scpisteundprosecco.de` und `resend._domainkey`, die Hauptadresse bleibt für ein Vereinspostfach (#24) frei.
4. **DMARC mit `p=none`:** Viele Postfächer, auch iCloud, stufen Mails ohne DMARC-Eintrag eher als Spam ein; `p=none` lässt dabei nichts abweisen, solange nur Resend für die Adresse verschickt.
5. **Mail-Einstellungen von Hand in Supabase statt im Repo:** GitHub hat bewusst keinen Supabase-Zugangsschlüssel (2026-12-03, „Betrieb“, KI Nr. 5) und kann die Einstellungen deshalb nicht übertragen. Die Werte stehen in `docs/betrieb.md`, Schritt D6.

## 2026-12-04 Aktuelle Bausteine der Abläufe (#29)

GitHub kündigt Node.js 20 für die Bausteine der Abläufe ab (Hintergrund im Issue #29). Prüfen tut das `tests/unit/ablaeufe.test.ts`.

### Von der KI entschieden (technisch)

1. **Neueste Hauptfassungen** statt der jeweils ersten mit Node.js 24: `actions/checkout`, `actions/setup-node` und `actions/upload-artifact` v7, `cloudflare/wrangler-action` v4.1.3. So rückt die nächste Abkündigung möglichst weit hinter den Urlaub. Die Sprünge ändern für diese Abläufe nichts: `checkout` v7 verweigert nur noch fremden Code aus Pull Requests anderer Kopien des Repos, und `wrangler-action` v4 nutzt wie bisher das `wrangler` aus `package-lock.json`.
2. **Bausteine, die Zugangsschlüssel bekommen, über die volle Commit-Kennung festgelegt,** Bausteine von GitHub selbst über die Hauptfassung (`@v7`). Eine Kennung kann niemand nachträglich auf anderen Code umbiegen; das zählt, wo ein Baustein den Cloudflare-Token sieht. Bausteine von GitHub selbst kommen vom selben Anbieter, dem wir mit Rechnern und Schlüsselverwaltung ohnehin vertrauen; über die Hauptfassung bekommen sie Sicherheitskorrekturen ohne eigenes Zutun. Bisher stand diese Regel nur als Kommentar in den Abläufen.
3. **Jeder neue Baustein muss im Test eingetragen werden,** mit der ersten Hauptfassung für Node.js 24. So prüft jemand bewusst, womit er läuft.

## 2026-12-04 Anmeldung (#3)

Umsetzung von ANM-01 und ANM-02 nach der Klärung im Issue #3 (Protokoll und Szenarien dort). Einstellungen im Betrieb: `docs/betrieb.md`, Schritt D8.

### Von der KI entschieden (technisch)

1. **Neues Paket `@supabase/supabase-js`** (MIT, von Supabase gepflegt): der offizielle Zugang zu Anmeldung und Datenbank. Selbst geschrieben wäre vor allem das sichere Erneuern der Anmeldung im Hintergrund fehleranfällig.
2. **Eigener Link in der Mail** (`…/?token_hash=…`), den die App selbst auswertet, statt des Standard-Links von Supabase. Der Standard-Link funktioniert nur im Browser, in dem der Code angefordert wurde; S3 verlangt aber, dass Carla auf dem Mac den Link tippt, auch wenn sie den Code auf dem Handy angefordert hat. Außerdem verbraucht so kein Programm, das Links in Mails vorab öffnet, den Link: Er wird erst im Browser eingelöst. Code und Link sind derselbe Einmal-Schlüssel; wer einen benutzt, hat beide verbraucht.
3. **Anzeigename in einer eigenen Tabelle `profiles`**, nicht bei der Anmeldung von Supabase: Die Mail-Adresse bleibt dort, wo die Datenbank-Schnittstelle nicht hinkommt; jede Person liest, legt an und ändert nur ihre eigene Zeile. Löschen geht nur mit dem ganzen Konto. Wer Namen von Mitspielern sehen darf, legen #4 und #5 fest.
4. **Namensregel in der App genau, in der Datenbank grob:** Die App zählt Zeichen so, wie man sie sieht (ein Emoji ist eines), die Datenbank kann das nicht. Sie verlangt deshalb nur 2 bis 80 Zeichen ohne Leerzeichen am Rand. Wer die App umgeht, kann also einen längeren Namen speichern, aber nichts Fremdes sehen oder ändern.
5. **Abmelden nur auf diesem Gerät** (F2); die Anmeldung liegt im Speicher des Geräts und wird im Hintergrund erneuert, solange man sich nicht abmeldet. Apps auf dem Home-Bildschirm behalten diesen Speicher auch nach längerer Pause.
6. **Angefangene Anmeldung im Speicher des Geräts** (Adresse und Zeitpunkt des letzten Codes): Das iPhone lädt eine App vom Home-Bildschirm beim Wechsel in die Mail-App manchmal neu; ohne Speicher stünde man dann wieder vor dem Mail-Feld, und die Sperre von 60 Sekunden wäre vergessen.
7. **Zwei Meldungen mehr als im Issue:** „Gerade wurde schon ein Code verschickt. Versuch es in einer Minute noch einmal.“, wenn Supabase eine zweite Mail innerhalb einer Minute ablehnt (z. B. von einem zweiten Gerät), und „Das hat nicht geklappt. Versuch es gleich noch einmal.“ für alle übrigen Fehler. Wortlaut zur Freigabe in der Vorschau.
8. **Test-Postfach der lokalen Supabase eingeschaltet** (Mailpit, `npm run db:start`), abweichend von 2026-12-03, „Technisches Grundgerüst“, Nr. 5: Ohne Postfach scheitert lokal das Verschicken des Codes, und die Rauchtests lesen Code und Link aus der echten Mail. Lokal sind bis zu 1.000 Mails pro Stunde erlaubt, damit die Tests nicht an die Grenze stoßen.
9. **Schlüssel der lokalen Supabase für Tests aus `supabase status`**, nicht fest im Repo: Auch die lokalen Standardschlüssel gehören nicht in den Code (`CONTRIBUTING.md`, Abschnitt 4), und die Tests brechen ab, wenn die Adresse nicht lokal ist.
10. **Adresse der Datenbank beim Bauen prüfen** (Fund aus der Vorschau): Stand in `VITE_SUPABASE_URL` die Adresse mit `/rest/v1`, baute GitHub die App trotzdem, und erst die Anmeldung scheiterte. Jetzt bricht das Bauen mit einer Meldung ab, die auf `docs/betrieb.md`, Schritt B5, verweist. Unter der allgemeinen Fehlermeldung der App steht zusätzlich ein kurzer technischer Hinweis (z. B. „404“), damit ein Fehler ohne Suche im Protokoll gemeldet werden kann.
11. **Rechte an Tabellen immer ausdrücklich vergeben** (Fund aus der Vorschau): Die Supabase-Projekte online geben neuen Tabellen keine Rechte von selbst, die lokale tat es bisher. Die erste Migration hatte deshalb lokal funktioniert, online aber nicht (Fehler 42501). Die lokale Supabase ist jetzt gleich eingestellt (`auto_expose_new_tables: false`), damit die Rechte-Tests so etwas künftig selbst finden.

## 2026-12-04 Datenschutz und Impressum (#26)

Impressum und Datenschutzerklärung stehen nur auf der Vereinsseite (`https://scpisteundprosecco.de/impressum` und `/datenschutz`) und gelten auch für Bingo; die Datenschutzerklärung dort hat einen eigenen Abschnitt „Bingo“. Entschieden in `sebivtt/scpp-homepage`, `docs/entscheidungen.md`, 04.12.2026, Nr. 5 und 5a; umgesetzt in `sebivtt/scpp-homepage#3`. Bingo verlinkt nur dorthin (Klärung im Issue #26).

Folge für dieses Repo: Ändert eine Entscheidung hier, welche Daten Bingo speichert, wo oder wie lange, muss der Abschnitt „Bingo“ auf der Vereinsseite nachgezogen werden (Issue in `sebivtt/scpp-homepage`).

### Von der KI entschieden (technisch)

1. **Ein Baustein `LegalLinks` für beide Seiten** (Anmeldeformular und Startseite nach der Anmeldung), mit den beiden Adressen als einziger Stelle im Code. Aufgebaut wie die Fußzeile der Vereinsseite (Sebastian in der Vorschau, 04.12.2026): „Impressum · Datenschutz“ in dieser Reihenfolge, kleinere Schrift, immer ganz unten am Bildschirm über einem dezenten Strich. Wie dort steht links „© 2026 Ski Club Piste&Prosecco“ mit festem Jahr und rechts „Impressum · Datenschutz“, auf dem iPhone hochkant untereinander (Sebastian in der Vorschau, 05.12.2026: „Die Seiten sollen da identisch sein.“). Abweichend davon die Farbe der Links (die von Bingo, damit sie auch im dunklen Modus lesbar sind) und das neue Fenster (Nr. 2).
2. **Neues Fenster mit `noopener`:** Die fremde Seite bekommt keinen Zugriff auf das Bingo-Fenster und kann es nicht umleiten; das Eingetippte bleibt stehen.
3. **Nur auf den zwei Seiten aus dem Issue,** nicht auf der Code-Seite, beim Namen oder bei Fehlermeldungen: Das Issue verlangt sie dort nicht, und auf diesen Seiten soll nichts vom einen nächsten Schritt ablenken. Von der Code-Seite kommt man über „Andere Mail-Adresse“ zurück zum Anmeldeformular.

## 2026-12-05 Datenschutzerklärung der Vereinsseite nachziehen (#44)

Die Datenschutzerklärung für Bingo steht nur auf der Vereinsseite (Eintrag 2026-12-04, „Datenschutz und Impressum (#26)“). Damit Spielende dort nichts Falsches über ihre Daten lesen, ist die dort genannte Folge jetzt eine feste Arbeitsregel; sie erweitert sie um „wer die Daten sieht“ und darum, dass das Issue in `sebivtt/scpp-homepage` vorher angelegt und hier als Abhängigkeit genannt wird. Wortlaut der Regel: `CLAUDE.md`, Abschnitt „Datenschutz und Sicherheit“. Die Vorlage für Pull Requests und Punkt 2 der unabhängigen Prüfung verweisen darauf (Klärung im Issue #44, 04.12.2026, nach `sebivtt/scpp-homepage#3`, F8).

## 2026-12-05 Erscheinungsbild (#38)

NFA-05 neu in `docs/anforderungen.md` (Wortlaut von Sebastian am 04.12.2026 im Issue #38 freigegeben). Farben, Schriften, Formen und Name nach der Klärung im Issue #38; maßgeblich ist der Text des Issues (Schrift Anton für Überschriften, Systemschrift für Text; das erste Klärungsprotokoll nennt noch Barlow). Beschreibung: `docs/gestaltung.md`.

### Von der KI entschieden (technisch)

1. **Neues Paket `@fontsource/anton`** (Lizenz OFL-1.1, von Fontsource gepflegt, zuletzt aktualisiert Juli 2026): liefert Anton als Datei mit der App aus, mit `font-display: swap` (Systemschrift, bis Anton geladen ist). Selbst eingebunden wäre dasselbe, nur ohne Aktualisierungen über `npm`. Eingebunden ist nur der lateinische Teil (mit Umlauten).
2. **Farben, Schriften, Abstände nur im obersten Abschnitt von `src/index.css`**, als benannte Werte; die Bildschirme nutzen Rollen wie `--color-card`. Dateien, die keine CSS-Werte lesen können (Manifest, `index.html`, Symbole, Anmelde-Mail), wiederholen den Wert, und ein Test vergleicht sie.
3. **Welche Seiten blauviolett sind:** Startseite, Code, Name (dritter Schritt der Anmeldung; „Name ändern“ sieht gleich aus) und die Meldungen beim Start. Alle anderen sind Arbeitsbildschirme. Kleiner Text auf blauvioletten Seiten steht auf einer Karte, weil Weiß auf Blauviolett nur für große Schrift reicht.
4. **Lesbarkeit per Test:** Ein Browser-Test misst auf allen Seiten, hell und dunkel, den Kontrast jedes sichtbaren Texts zu seinem Hintergrund nach WCAG AA. Ausgegraute Knöpfe sind wie in WCAG ausgenommen.
5. **Textgröße des iPhones:** Auf iPhone und iPad nimmt die App die Grundschrift aus der Einstellung „Textgröße“ (`-apple-system-body`), Schriftgrößen in `rem`. Auf dem Mac nicht, dort wäre sie zu klein. Seitliche Abstände und die großen Titel wachsen nur bis zu einem Anteil der Bildschirmbreite mit; sonst bliebe bei doppelter Schrift auf dem iPhone SE kaum Platz (Befund B1 der unabhängigen Prüfung).
6. **Statusleiste durchsichtig** (`black-translucent`): Auf dem Home-Bildschirm reicht das Blauviolett bis unter die Uhrzeit, die dann weiß erscheint.
7. **Logo als Datei `public/logo.svg`**, bis zum Austausch ein selbst gezeichneter Platzhalter (Berg und Schriftzug „SC PISTE & PROSECCO“), ohne Teile aus den Vereinsunterlagen. App-Symbol als eigene Zeichnung (`public/icon.svg`).
8. **Anmelde-Mail:** nur Name und Farben (Code auf Gelb, Link Blauviolett), ohne Bilder und eigene Schrift. Absendername bleibt „Bingo“ (`docs/betrieb.md`, D6); das Issue verlangt dort keine Änderung.

## 2026-12-05 Meine Spiele und Spiel anlegen (#32)

BRT-05 bekommt in `docs/anforderungen.md` den Satz „Titel und Enddatum bleiben änderbar, solange das Spiel läuft.“ (von Sebastian am 04.12.2026 freigegeben, Frage 10 im Protokoll von #4). Klärung und Szenarien im Issue #32.

Nachtrag aus der Vorschau (05.12.2026): Ein Feld kann mehrere erlaubte Nachweise haben, einer davon genügt. BRT-04 bekommt dafür einen neuen Wortlaut (von Sebastian am 05.12.2026 freigegeben, Frage 5 im „Protokoll der Klärung (05.12.2026)“ in #32). Die Voreinstellung in #32 sind vier Häkchen; je Feld folgt in #33, das Abhaken mit mehreren erlaubten Nachweisen in #50.

### Von der KI entschieden (technisch)

1. **Zwei Tabellen, `games` und `players`.** Ein Spiel sehen nur seine Mitspieler, ändern und löschen nur der Ersteller; das prüft die Datenbank (Zugriffsregeln, dazu Rechte nur an einzelnen Spalten). Den Ersteller trägt die Datenbank beim Anlegen selbst als Mitspieler ein. Weitere Mitspieler kommen erst mit dem Einladen (#36) dazu; bis dahin kann niemand über die Schnittstelle jemanden eintragen. Anzeigenamen der Mitspieler zeigt #32 noch nicht; wer sie sehen darf, regelt #36.
2. **Sperren nach dem Start in der Datenbank:** Ein Trigger lehnt nach dem Start jede Änderung an Größe, Freifeld, Schaltern und Voreinstellung ab, nach dem Ende jede Änderung überhaupt, und ein Enddatum, das nicht nach heute (deutsche Zeit) liegt. Start, Ersteller und Anlegezeit kann niemand über die Schnittstelle setzen; Starten kommt mit #6 als eigener Ablauf.
3. **Spielende nur über das Enddatum:** Beendet ist ein gestartetes Spiel ab 0:00 Uhr deutscher Zeit am Tag nach dem Enddatum. Das Beenden von Hand (#7) ergänzt das dort. Ein nie gestartetes Spiel bleibt in Vorbereitung, auch wenn sein Enddatum vorbei ist.
4. **Titel genau in der App, grob in der Datenbank,** wie beim Anzeigenamen (2026-12-04, „Anmeldung (#3)“, Nr. 4): Die App zählt 60 Zeichen so, wie man sie sieht; die Datenbank verlangt nur 1 bis 240 Zeichen ohne Leerzeichen am Rand.
5. **Sofort speichern je Feld:** Jede Änderung speichert nur das geänderte Feld, nacheinander in der Reihenfolge der Eingabe. So überschreiben sich zwei Geräte nicht gegenseitig, und die zuletzt gespeicherte Änderung gilt (G4). Der Titel wird beim Verlassen des Felds gespeichert. „Zurück“ wartet, bis alles gespeichert ist, und speichert Titel und Enddatum noch einmal, wenn sie vom gespeicherten Stand abweichen (nach einem Funkloch, oder wenn Safari das Titelfeld beim Antippen nicht verlässt); nur wenn das scheitert, bleibt die Seite mit der Meldung stehen (unabhängige Prüfung B1, V1). Scheitert das Speichern, bleibt Eingetipptes (Titel, Enddatum) stehen; Schalter und Auswahl springen auf den zuletzt gespeicherten Stand zurück, damit nichts gespeichert aussieht, was es nicht ist (V2).
6. **Kennung des neuen Spiels aus der App:** Wird „Spiel anlegen“ nach einem Funkloch wiederholt, obwohl der erste Versuch angekommen war, scheitert die Wiederholung an der schon vergebenen Kennung; die App lädt dann das vorhandene Spiel. So entsteht kein Spiel doppelt (G4).
7. **Ohne Netz sofort melden:** Supabase wiederholt Leseabfragen bei Netzfehlern selbst, zusammen rund 7 Sekunden. Meldet das Gerät selbst „kein Netz“, zeigt die App die Meldung sofort; bei wackligem Netz, das das Gerät noch als verbunden meldet, bleiben die Wiederholungen.
8. **Seiten ohne eigene Adresse:** „Meine Spiele“, „Neues Spiel“ und die Einstellungen wechseln innerhalb der App; nach dem Neuladen steht man wieder auf „Meine Spiele“. Eigene Adressen braucht es erst für den Einladungslink (#36).
9. **Voreinstellung 5×5** für ein neues Spiel, die übliche Bingo-Größe; das Issue legt keine fest.
10. **Kleine Brettvorschau** in den Einstellungen mit „Frei“ in der Mitte und dem Satz „Nötig sind 24 Aufgaben.“ (Szenario A3); das eigentliche Brett mit Aufgaben kommt mit #33. Wortlaut zur Freigabe in der Vorschau, ebenso „Zurück“, „Spiel anlegen“, „Enddatum entfernen“, „Einstellungen“ und „Nochmal versuchen“.
11. **Rückfrage beim Löschen als Hinweisfenster des Geräts** (`confirm`), wie auf dem iPhone üblich, statt eines eigenen Fensters.
12. **Wer sein Konto löscht, löscht seine Spiele mit,** auch für die Mitspieler; so bleibt kein Spiel ohne Ersteller zurück. Steht in `docs/betrieb.md`, „Konto auf Wunsch löschen“; ob das so bleiben soll, klären #27 und #45.
13. **Datenschutzerklärung der Vereinsseite nicht betroffen:** Ihr Abschnitt „Bingo“ (Stand 04.12.2026) nennt schon die Spielstände, sichtbar für alle Mitspieler eines Spiels, bei Supabase in Frankfurt, gespeichert bis zur Bitte um Löschung. Titel und Einstellungen eines Spiels gehören dazu; neue Dienste, Orte, Fristen oder Empfänger kommen nicht hinzu.
14. **Voreinstellung als Liste in einer Spalte** (`default_proof_types`) statt vier Ja/Nein-Spalten: Die Datenbank prüft die Regeln aus der Klärung selbst („Keiner“ nur allein, mindestens eins, nichts doppelt). Eigene Migration, weil die erste schon in der Testdatenbank ist; die alte Spalte fällt dort gleich weg, weil sie nie in der echten Datenbank war. Beim Übertragen der alten Werte ist die Sperre nach dem Start kurz aus, sonst bräche die Migration an gestarteten Spielen ab.
15. **Tabellenrechte ganz neu vergeben** (unabhängige Prüfung V3, V4; Migration `20261205140000_games_grants.sql`): Supabase gibt angemeldeten Personen an neuen Tabellen voreingestellt auch die Rechte TRUNCATE, TRIGGER und REFERENCES. Über die Schnittstelle der App ist keins davon erreichbar; trotzdem werden an `games` und `players` erst alle Rechte entzogen und dann nur die gewollten neu vergeben, und ein Test prüft die vollständige Liste. Außerdem lehnt die Prüfung der Nachweise eine verschachtelte Liste ausdrücklich ab, statt mit einem Fehler abzubrechen.

## 2026-12-05 Brett füllen (#33)

Klärung und Szenarien im Issue #33 (B1–G8 vom 04.12.2026, Nachtrag M1–M10 vom 05.12.2026). Glossar um „Stichwort“ ergänzt (CONTRIBUTING.md, Abschnitt 1).

### Von der KI entschieden (technisch)

1. **Eine Tabelle `tasks`, eine Zeile je Aufgabe mit ihrem Feld** (Zeile und Spalte ab 0). Ein leeres Feld hat keine Zeile; „Feld leeren“ löscht sie. Ohne Feld (beide leer) steht eine Aufgabe unter „Nicht mehr auf dem Brett“. Das Feld wird als Zeile und Spalte gespeichert, nicht als laufende Nummer: So fallen beim Verkleinern die rechte Spalte und die untere Zeile weg, und die übrigen Aufgaben bleiben, wo sie waren.
2. **Rechte prüft die Datenbank:** Aufgaben sieht der Ersteller immer, Mitspieler erst nach dem Start oder, wenn der Schalter an ist, schon vorher; Fremde nie. Füllen, Leeren, Tauschen und den Nachweis ändern darf nur der Ersteller und nur vor dem Start; danach nur Text und Stichwort, nach dem Ende nichts mehr (Trigger und Zugriffsregeln, Rechte nur an einzelnen Spalten wie in Nr. 15 von #32). Für den Nachweis je Feld gilt dieselbe Prüfung wie für die Voreinstellung. Das Leeren sperrt eine Zugriffsregel, kein Trigger, damit sich ein Konto mit laufenden Spielen weiter löschen lässt (`docs/betrieb.md`).
3. **Verkleinern und Freifeld räumt die Datenbank auf:** Ändert sich Größe oder Freifeld, setzt sie Aufgaben ohne Platz selbst nach „Nicht mehr auf dem Brett“; nichts wird gelöscht. Die App rechnet dasselbe schon beim Umstellen aus, damit die Liste sofort stimmt. Die Liste ist nach Text sortiert.
4. **Zurückholen ins erste leere Feld:** „Zurückholen“ setzt eine Aufgabe aus „Nicht mehr auf dem Brett“ ins erste leere Feld (zeilenweise von oben links); von dort lässt sie sich mit „Tauschen“ weiterschieben. Gibt es kein leeres Feld, ist der Knopf gesperrt. Wortlaut „Zurückholen“ zur Freigabe in der Vorschau. Löschen lassen sich Aufgaben in dieser Liste nicht; das Issue verlangt es nicht („nichts geht verloren“).
5. **Tauschen in einem Schritt:** Eine Datenbank-Funktion (`swap_cells`) tauscht beide Felder in einer Transaktion; ist das andere Feld leer, verschiebt sie die Aufgabe. Sie läuft mit den Rechten der aufrufenden Person, also gelten dieselben Zugriffsregeln und Sperren. Dass ein Feld nur eine Aufgabe hat, prüft die Datenbank erst am Ende der Transaktion; so scheitert bei zwei gleichzeitigen Tauschvorgängen einer, ohne dass etwas verloren geht. Antippen desselben Felds oder „Abbrechen“ unter dem Hinweis bricht das Tauschen ab.
6. **Fenster als echtes Fenster des Browsers** (`dialog`): Die Seite dahinter ist gesperrt, die Vorlesefunktion liest nur das Fenster. Gespeichert wird erst mit „Speichern“ oder „Speichern und weiter“, nicht bei jeder Eingabe; scheitert es, bleiben Text, Stichwort und Häkchen im Fenster stehen. Die Kennung einer neuen Aufgabe erzeugt die App vorher, damit eine nach einem Funkloch wiederholte Eingabe keine zweite Aufgabe ergibt (wie Nr. 6 von #32). Zusätzlich gibt es „Abbrechen“ zum Schließen ohne Speichern und für Mitspieler „Schließen“ (Wortlaut zur Freigabe in der Vorschau). Die Knöpfe zum Speichern sind gesperrt, solange die Aufgabe leer ist; vor dem Start leert „Feld leeren“ ein Feld.
7. **„Speichern und weiter“** öffnet das nächste Feld zeilenweise, ohne das Freifeld, nach dem Start das nächste gefüllte; nach dem letzten Feld schließt sich das Fenster.
8. **Stichwort:** Vorgeschlagen ist das erste Wort der Aufgabe ohne Satzzeichen am Ende, auf 12 Zeichen gekürzt, damit der Vorschlag ohne Meldung gespeichert werden kann. Der Vorschlag folgt dem Text, bis das Stichwort selbst geändert wird. Bis 5×5 zeigt das Fenster kein Stichwort, und ein früher gespeichertes bleibt unberührt, falls das Brett wieder größer wird. Auf dem Brett steht bei 6×6 und 7×7 das Stichwort (ohne Stichwort der Text), bis 5×5 der Text.
9. **Höchstlängen genau in der App, grob in der Datenbank,** wie beim Titel (Nr. 4 von #32): 120 und 12 Zeichen, wie man sie sieht; die Datenbank verlangt höchstens das Vierfache und keine Leerzeichen am Rand.
10. **Gleiche Aufgabe:** Der Hinweis „Steht schon auf Feld 7.“ erscheint schon beim Tippen unter dem Feld „Aufgabe“; Aufgaben unter „Nicht mehr auf dem Brett“ zählen nicht, weil sie kein Feld haben. Felder zählen zeilenweise von oben links ab 1.
11. **Zeichen für die Nachweise selbst gezeichnet** (Kamera, Filmkamera, Person mit Haken), mit der App ausgeliefert. Vorgelesen wird je Feld zuerst „Feld 3:“ mit der Aufgabe, dann der Nachweis in Worten, z. B. „Nachweis: Foto oder Bestätigung“; ein leeres Feld heißt „Feld 4: leer“. Aussehen zur Entscheidung in der Vorschau.
12. **Brett ohne Karte über die ganze Breite,** über den Einstellungen; so ist bei 7×7 auf einem iPhone mit 390 Punkten Breite jedes Feld mindestens 44 Punkte groß, die Fläche, die Apple zum Antippen empfiehlt. Auf dem iPhone SE (320 Punkte) sind es rund 38. Die kleine Brettvorschau bleibt nur bei „Neues Spiel“; der Satz „Nötig sind 24 Aufgaben.“ steht beim Ersteller vor dem Start jetzt unter dem Brett, darunter „Noch … Felder ohne Aufgabe“.
13. **Spiel und Aufgaben werden zusammen geladen,** bevor die Seite erscheint; sonst gäbe es ohne Netz zwei Meldungen auf einmal (Fund eines bestehenden Tests). Danach lädt die App die Aufgaben neu, wenn Größe oder Freifeld gespeichert sind und nach Tauschen oder Zurückholen.
14. **Mitspieler lesen den Anzeigenamen des Erstellers** ihrer Spiele (Zugriffsregel an `profiles`), für „Tom bereitet das Brett noch vor.“. Wer die Namen aller Mitspieler sieht, regelt weiter #36.
15. **Nach dem Start** zeigt das Fenster des Erstellers die Häkchen gesperrt und weder „Tauschen“ noch „Feld leeren“; bei 6×6 und 7×7 darf auch das Stichwort nicht leer werden (App und Datenbank, unabhängige Prüfung, Befund 1, Migration `20261205160000_tasks_keyword_locked.sql`); leere Felder lassen sich nicht mehr antippen. „Nicht mehr auf dem Brett“ und „Noch … Felder ohne Aufgabe“ stehen nur vor dem Start da. Was beim Start mit Aufgaben ohne Feld geschieht, klärt #6.
16. **Datenschutzerklärung der Vereinsseite nicht betroffen:** Aufgaben gehören wie Titel und Einstellungen zu den Spielständen, die ihr Abschnitt „Bingo“ (Stand 04.12.2026) schon nennt: sichtbar für die Mitspieler eines Spiels, bei Supabase in Frankfurt, gespeichert bis zur Bitte um Löschung. Dass Mitspieler den Anzeigenamen des Erstellers sehen, steht dort ebenfalls. Neue Dienste, Orte, Fristen oder Empfänger kommen nicht hinzu.

## 2026-12-05 Einladen und Beitreten (#36)

EIN-01 bekommt in `docs/anforderungen.md` den Wortlaut „… Wer ihn öffnet, sich anmeldet und ‚Beitreten‘ tippt, ist Mitspieler; in der App geht es auch mit einem Code. …“ (von Sebastian am 04.12.2026 freigegeben, Frage 10 im „Protokoll der Klärung (04.12.2026)“ in #5). Klärung und Szenarien im Issue #36. Glossar um „Einladungscode“, „Einladungsseite“ und „Beitreten“ ergänzt.

### Von der KI entschieden (technisch)

1. **Link und Code sind dasselbe:** Der Link lautet `…/einladung/<Code>`, also gilt und endet er genau wie der Code. Erneuern (#37) ändert nur den Code.
2. **Eigene Tabelle `game_invites` für die Codes,** nicht eine Spalte in `games`: Mitspieler lesen ihr Spiel, den Code aber nicht, weil laut Issue der Ersteller teilt. Den Code liest über die Schnittstelle nur der Ersteller; setzen oder ändern kann ihn niemand, die Datenbank vergibt ihn beim Anlegen selbst (auch für schon vorhandene Spiele). „Einladen“ und „Link kopieren“ sieht deshalb nur der Ersteller, und nur, solange das Spiel nicht beendet ist.
3. **Code aus 32 Zeichen** (A–Z und 2–9 ohne 0, O, 1, I), zufällig aus der Zufallsquelle für Schlüssel (`pgcrypto`), nicht aus der einfachen, die sich vorhersagen lässt. Das ergibt gut eine Milliarde Codes.
4. **Ansehen und Beitreten über zwei Datenbank-Funktionen** (`invite_preview`, `join_game`), nur für Angemeldete. Ohne Anmeldung fragt die App die Datenbank gar nicht, die Einladungsseite zeigt dann nur den festen Satz (V2). Titel, Größe, Enddatum und Name des Erstellers gibt `invite_preview` nur heraus, wenn man beitreten kann; sonst nur, warum nicht.
5. **Durchprobieren gesperrt:** Nach 10 falschen Codes in 15 Minuten nimmt die Datenbank von diesem Konto vorerst keinen Code mehr an, auch keinen richtigen (sonst ließe sich weiter raten). Dafür merkt sie sich falsche Versuche je Konto (Tabelle `invite_attempts`, für niemanden über die Schnittstelle lesbar) und löscht sie nach 15 Minuten. Raten dauerte so je Konto Jahrzehnte; jedes weitere Konto braucht eine eigene Mail-Adresse. Meldung „Zu viele falsche Codes. Versuch es in 15 Minuten noch einmal.“ (in der Vorschau von Sebastian freigegeben). Ein Code in falscher Form (z. B. zu kurz), auch in einem Link, prüft schon die App; er zählt nicht als Versuch (unabhängige Prüfung, Befund 4). Wer mit dem Code seines eigenen Spiels kommt, landet auch während der Sperre darin (Befund 5); das verrät nichts zum Raten. Gleichzeitig abgeschickte Codes eines Kontos zählen nacheinander, sonst kämen sie über 10 hinaus (Befund 9; Migration `20261205180000_invites_attempts.sql`).
6. **Höchstens 30 und gleichzeitiges Beitreten:** `join_game` sperrt das Spiel kurz, zählt dann die Mitspieler und trägt ein. Zwei gleichzeitige Beitritte zählen so nacheinander (G2); ein zweiter Tipp derselben Person findet sie schon eingetragen (G1).
7. **Gleicher Name:** Ob im Spiel schon jemand so heißt, vergleicht die Datenbank selbst, ohne Rücksicht auf Groß- und Kleinschreibung; die App bekommt nur „ja“ oder „nein“, keine Namen. Der Hinweis kommt beim Antippen von „Beitreten“, vor dem Beitritt; „So lassen“ tritt bei, „Name ändern“ öffnet die Namensseite und führt danach zurück zur Einladung. Die Namen aller Mitspieler braucht #36 damit nicht; wer sie sieht, kommt mit der Mitspielerliste (#37). Wer den Link hat, könnte durch wiederholtes Umbenennen herausfinden, ob ein bestimmter Name im Spiel vorkommt (Befund 6); das bleibt so, weil er ohnehin beitreten und dann alle Namen sehen kann.
8. **Zurück zur Einladung nach der Anmeldung:** Die App merkt sich einen geöffneten Einladungslink auf dem Gerät und zeigt danach die normale Adresse. So übersteht die Einladung die Anmeldung, auch wenn das iPhone die Seite beim Wechsel in die Mail-App neu lädt oder der Link aus der Mail auf die Startseite führt. Verlässt man die Einladung (Beitreten, Zurück), vergisst die App sie.
9. **Code in der App:** „Spiel beitreten“ führt zu einem Codefeld ohne Autokorrektur und Wortvorschläge, Leerzeichen und Kleinschreibung zählen nicht; „Weiter“ zeigt die Einladungsseite (Wortlaut „Weiter“ in der Vorschau freigegeben). Ein Spiel, in dem man schon ist, öffnet sich direkt (E7).
10. **„Einladen“ nur, wo es ein Teilen-Menü gibt** (iPhone, Safari am Mac); sonst bleibt „Link kopieren“ mit der Bestätigung „Link kopiert.“ (in der Vorschau freigegeben).
11. **Keine Links zu Impressum und Datenschutz auf der Einladungsseite ohne Anmeldung,** wie bei den übrigen Schritten der Anmeldung (2026-12-04, „Datenschutz und Impressum (#26)“, Nr. 3); „Anmelden“ führt zum Anmeldeformular, das sie zeigt.
12. **Code zusammen mit dem Spiel laden:** Die Spielseite lädt Spiel, Aufgaben und Einladungscode zusammen und erscheint erst, wenn alles da ist (wie Nr. 13 von #33). Getrennt geladen, gab es ohne Netz zwei Meldungen auf einmal; das zeigte ein bestehender Test aus #32. Scheitert eins davon, gilt „Nochmal versuchen“ für die ganze Seite (Befund 7). Ein kaputter Einladungslink, der sich nicht entschlüsseln lässt, zeigt die Meldung „ungültig“ statt einer weißen Seite (Befund 1).
13. **Datenschutzerklärung der Vereinsseite nicht betroffen** (von Sebastian am 05.12.2026 bestätigt, Vorschau-Kommentar in #36 und Antwort zu Befund 2 der unabhängigen Prüfung): Dass angemeldete Link-Inhaber Titel und Namen des Erstellers schon vor dem Beitritt sehen, gehört zu „sehen alle Mitspieler deines Spiels“, weil der Ersteller den Link selbst an künftige Mitspieler gibt. Die Fehlversuche je Konto (15 Minuten) sind eine kurzlebige Schutzmaßnahme ohne neue Dienste, Orte oder Empfänger. Der im Browser gemerkte Einladungscode gehört zur Anmeldung, die der Abschnitt „Im Browser“ schon nennt, und ist technisch nötig.

## 2026-12-05 Mitspieler verwalten (#37)

EIN-02 bekommt in `docs/anforderungen.md` den Satz „Entfernte kann er wieder zulassen. Mitspieler außer dem Ersteller können selbst austreten.“ (von Sebastian am 04.12.2026 freigegeben, Text von #37 und „Protokoll der Klärung (04.12.2026)“ in #5). Klärung und Szenarien im Issue #37. Glossar um „Entfernen“, „Wieder zulassen“, „Austreten“ und „Link erneuern“ ergänzt.

**Regel zum Löschen beim Entfernen und Austreten** (Akzeptanzkriterium 3 von #37; #6 bis #10 halten sich daran): Entfernen und Austreten löschen Brett, Haken und Beweise der Person; sie verschwindet aus Rangliste und Verlauf. Bestätigungen, die sie anderen gegeben hat, bleiben gültig. Fällt dadurch der Gewinner weg, ist Gewinner, wer unter den Verbleibenden als Erster ein Bingo hatte. Technisch heißt das für diese Issues: Alles, was einem Mitspieler gehört (Brett, Haken, Beweise), hängt an seiner Zeile in `players` und wird mit ihr gelöscht (`on delete cascade`); Beweisdateien im Speicher löscht die Datenbank nicht von selbst, das regelt das Issue zu den Beweisen. Eine Bestätigung hängt dagegen am bestätigten Feld, nicht an der Person, die bestätigt hat. Der Gewinner wird aus den verbleibenden Haken bestimmt, nicht einmal festgehalten.

### Von der KI entschieden (technisch)

1. **Eigene Tabelle `removed_players` für „Entfernt“:** Wer entfernt ist, steht dort, bis der Ersteller ihn wieder zulässt; Ausgetretene stehen dort nicht, sie können wieder beitreten. Lesen darf die Tabelle nur der Ersteller des Spiels; eintragen und löschen niemand direkt, nur die Funktionen aus Nr. 2. Ein gelöschtes Spiel oder Konto nimmt die Einträge mit (`docs/betrieb.md`, „Konto auf Wunsch löschen“).
2. **Entfernen, Wieder zulassen, Austreten und Link erneuern als Datenbank-Funktionen** (`remove_player`, `readmit_player`, `leave_game`, `renew_invite`), die selbst prüfen, wer was darf: nur der Ersteller entfernt, lässt zu und erneuert; der Ersteller kann sich weder entfernen noch austreten; nach dem Spielende lehnen sie Entfernen und Austreten ab. Sie sperren das Spiel kurz, wie `join_game` (2026-12-05, #36, Nr. 6); so laufen Entfernen, Austreten und Beitreten nacheinander, und wer gerade entfernt wird, kommt nicht gleichzeitig wieder hinein (G4, soweit es ihn ohne Abhaken schon gibt). Zweimal entfernen gilt als einmal.
3. **Nur wer mitspielt, kann entfernt werden:** Sonst könnte der Ersteller beliebige Konten auf „Entfernt“ setzen und so deren Anzeigenamen sehen.
4. **Wer welche Namen sieht** (Zugriffsregel an `profiles`): Mitspieler die Namen aller Mitspieler gemeinsamer Spiele, der Ersteller zusätzlich die der von ihm Entfernten. Das ersetzt den Vorbehalt in Nr. 14 von #33 und Nr. 7 von #36. Mail-Adressen stehen weiter nur in `auth.users`, das über die Schnittstelle nicht erreichbar ist.
5. **Liste über eine Funktion `list_players`,** die mit den Rechten der aufrufenden Person läuft: Wer das Spiel nicht sieht, bekommt nichts; die Entfernten bekommt nur der Ersteller. Reihenfolge: Mitspieler nach Beitritt (der Ersteller zuerst), Entfernte nach dem Zeitpunkt des Entfernens.
6. **Entfernte und der Link:** Die Einladung zeigt „Du wurdest aus diesem Spiel entfernt.“ ohne Titel und Namen und ohne „Nochmal versuchen“; das zählt nicht als falscher Code. Das gilt auch mit einem erneuerten Code. In der App selbst verschwindet das Spiel aus „Meine Spiele“; ist die Spielseite noch offen, führt das nächste Laden dorthin zurück.
7. **Rückfragen als Hinweisfenster des Geräts,** wie beim Löschen eines Spiels (2026-12-05, #32, Nr. 11), mit dem Wortlaut aus dem Issue. „Wieder zulassen“ fragt nicht nach: Das Issue verlangt es nicht, und es ändert nichts, bis die Person selbst beitritt.
8. **„Link erneuern“ in der Karte „Mitspieler einladen“** unter „Link kopieren“, weil es Link und Code dort ändert; der neue Code steht sofort da. Platz und Aussehen zur Entscheidung in der Vorschau. „Austreten“ steht als roter Knopf unter der Mitspielerliste.
9. **Nach dem Spielende nur noch die Namen:** keine Knöpfe zum Entfernen, Wieder zulassen oder Austreten; die Karte „Mitspieler einladen“ fehlt dann schon seit #36. Wieder zulassen und Erneuern lehnt die Datenbank nach dem Ende nicht ab, weil sie dann nichts mehr bewirken: Beitreten geht nicht mehr.
10. **Datenschutzerklärung der Vereinsseite betroffen:** Dass alle Mitspieler die Anzeigenamen sehen, steht dort schon. Neu sind die Liste „Entfernt“ (nur für den Ersteller, bis zum Wieder zulassen) und das sofortige Löschen beim Entfernen und Austreten; bisher steht dort, Spielstände blieben bis zur Bitte um Löschung. Auf Sebastians Wunsch (Vorschau-Kommentar in #37, 06.12.2026) sammelt `sebivtt/scpp-homepage#36` diese und künftige Änderungen am Abschnitt „Bingo“; #37 nennt es als Abhängigkeit.
11. **Befunde der unabhängigen Prüfung (alle gering):** B1: Wer genau während „Link erneuern“ mit dem alten Code beitrat, kam noch hinein; `find_invite` prüft den Code jetzt nach dem Sperren des Spiels noch einmal (Migration `20261206120000_find_invite_recheck_code.sql`). B2: Tippt der Ersteller „Entfernen“ bei jemandem, der gerade selbst ausgetreten ist, verschwindet die Person ohne Fehlermeldung aus der Liste, ohne unter „Entfernt“ zu landen. B3: Geht die Antwort auf „Link erneuern“ verloren, lädt die Karte den Code neu, damit kein ungültiger Code zum Teilen dasteht; während der Anfrage ist der Knopf gesperrt.

## 2026-12-06 Spiel starten und Felder ohne Nachweis abhaken (#6)

SPL-02 bekommt in `docs/anforderungen.md` den Satz „Einen Haken ohne Nachweis kann man zurücknehmen, solange das Spiel läuft. Mitspieler sehen die Bretter der anderen, nur lesend.“ (von Sebastian am 04.12.2026 freigegeben, Frage 7 im „Protokoll der Klärung (04.12.2026)“ in #6). Klärung und Szenarien im Issue #6, Nachtrag G11 vom 06.12.2026. Glossar um „Eigenes Brett“, „Starten“, „Abhaken“ und „Haken zurücknehmen“ ergänzt (von Sebastian am 06.12.2026 im Chat freigegeben).

**Aufgaben unter „Nicht mehr auf dem Brett“ beim Start** (beantwortet die offene Frage aus Nr. 15 von „Brett füllen (#33)“; Sebastian am 06.12.2026, „Protokoll der Nachklärung“ in #6): Sie bleiben gespeichert, kommen aber auf kein Brett; die Rückfrage beim Start nennt ihre Zahl. Nach dem Start sieht sie niemand mehr, auch nicht über die Datenbank-Schnittstelle. Vor dem Start sieht sie nur der Ersteller, auch wenn „Aufgaben vorher sichtbar“ eingeschaltet ist; die App zeigt die Liste ohnehin nur ihm (Befund B-1 der unabhängigen Prüfung).

### Von der KI entschieden (technisch)

1. **Eine Tabelle `board_cells` für die eigenen Bretter:** je Mitspieler und Aufgabe eine Zeile mit dem Feld auf seinem Brett und dem Zeitpunkt des Hakens (leer heißt offen). Die Aufgabe selbst bleibt in `tasks`; so sehen alle die Korrekturen des Erstellers, und Haken bleiben (S8). Die Zeile hängt an der Zeile in `players` und geht beim Entfernen und Austreten mit ihr weg (Regel aus „Mitspieler verwalten (#37)“). Das Freifeld hat keine Zeile; es gilt immer als erledigt.
2. **Mischen in der Datenbank:** Beim Start (Trigger auf `games.started_at`) und beim Beitritt danach (Trigger auf `players`) verteilt die Datenbank die Aufgaben, mit eigener Anordnung zufällig, sonst wie beim Ersteller. Der Zufall kommt aus der sicheren Zufallsquelle (`gen_random_uuid`), wie beim Einladungscode. Starten und Beitreten sperren dieselbe Zeile in `games`, also bekommt jeder genau ein Brett. Über die Schnittstelle schreibt niemand in `board_cells`; lesen dürfen alle Mitspieler des Spiels.
3. **Starten, Abhaken, Zurücknehmen als Datenbank-Funktionen** (`start_game`, `check_cell`, `uncheck_cell`), die selbst prüfen: nur der Ersteller startet, nur ohne leeres Feld (bei 6×6 und 7×7 auch nicht ohne Stichwort, wie „Noch … Felder ohne Aufgabe“) und nicht nach dem Enddatum; ein Enddatum heute ist erlaubt, das Spiel läuft dann bis 23:59 Uhr. Ein zweites Starten ändert nichts. Abhaken und Zurücknehmen nur auf dem eigenen Brett, nur solange das Spiel läuft und nur bei Nachweis „keiner“. Ein zweites Abhaken (zwei Geräte) behält den ersten Zeitpunkt; dafür sperrt die Funktion die Zeile kurz (G6).
4. **Ein Tipp öffnet bei jeder Größe die Karte;** der Ersteller korrigiert nach dem Start von dort mit „Aufgabe korrigieren“ (Wortlaut zur Freigabe in der Vorschau) im Fenster aus #33. „Speichern und weiter“ folgt dabei den Feldern seines eigenen Bretts. Zwei Rauchtests aus #33 öffnen das Fenster deshalb jetzt über die Karte.
5. **Rückfragen:** Vor dem Start ein eigenes Fenster mit „Starten“ und „Abbrechen“, weil das Hinweisfenster des Geräts nur „OK“ kennt (anders als Nr. 11 von #32). Die Rückfrage zu „Doch nicht erledigt“ steht in der Karte selbst, damit nicht zwei Fenster übereinanderliegen. Ist das Enddatum schon vorbei, kommt die Meldung schon beim Antippen von „Spiel starten“, ohne Rückfrage.
6. **Aussehen:** Erledigte Felder sind sonnengelb wie das Freifeld, mit Haken oben links; vorgelesen „Feld 7: Glühwein getrunken, erledigt“. Das Freifeld lässt sich nach dem Start antippen und zeigt „Freifeld – von Anfang an erledigt.“. Über dem Brett steht der Zähler. Zur Entscheidung in der Vorschau.
7. **„Brett von Ben“** liegt über der Spielseite, die darunter erhalten bleibt. Eigenes und fremdes Brett laden Aufgaben und Haken neu, wenn man in die App zurückkehrt; dazwischen gibt es keine Live-Aktualisierung.
8. **Das eigene Brett lädt die Spielseite zusammen mit Spiel und Aufgaben** (wie Nr. 13 von #33); nach dem Start lädt sie alles neu.
9. **Datenschutzerklärung der Vereinsseite nicht betroffen:** Bretter, Haken und ihre Zeitpunkte gehören zu den Spielständen, die ihr Abschnitt „Bingo“ schon nennt, sichtbar für die Mitspieler eines Spiels, bei Supabase in Frankfurt. Gelöscht werden sie wie die übrigen Spielstände, beim Entfernen und Austreten sofort (das sammelt schon `sebivtt/scpp-homepage#36`). Neue Dienste, Orte, Fristen oder Empfänger kommen nicht hinzu.
10. **Befunde der unabhängigen Prüfung:** V-1 (mittel, im Test nachgestellt): Leerte der Ersteller auf einem zweiten Gerät ein Feld, während der Start lief, fehlte das Feld danach auf allen Brettern. Ein Trigger beim Leeren sieht jetzt nach dem Warten unter einer Sperre auf das Spiel noch einmal nach (Migration `20261206140000_tasks_clear_while_starting.sql`); Spiel und Konto lassen sich weiter löschen. Gleichzeitiges Tauschen ließ sich nicht nachstellen; Tests sichern beide Reihenfolgen ab, ebenso Beitreten und Starten gleichzeitig (B-3). B-4: Wer das Spiel vor dem Start offen hat, sieht beim Zurückkehren in die App sein Brett, sobald gestartet ist. B-5: Scheitert das Neuladen des eigenen Bretts, gibt es „Nochmal versuchen“ wie beim fremden Brett. B-6 (Meldung „cells_missing“, wenn auf dem zweiten Gerät ein Feld genau vor dem Start geleert wird) bleibt: sehr selten, nichts geht verloren, und nach dem Neuladen steht der Hinweis „Noch 1 Feld ohne Aufgabe“.
