# Betrieb

Wo Bingo im Internet läuft, wie Änderungen dorthin kommen und was Sebastian im Betrieb tun muss. Eingerichtet mit #21 und #22 (Mailversand); warum so: `docs/entscheidungen.md`, Einträge „Betrieb (#2, #21)“ und „Mailversand (#22)“.

## Wo was läuft

| Was | Wo | Adresse |
|---|---|---|
| Internet-Adresse `scpisteundprosecco.de` | gekauft bei INWX (Rechnung jährlich), verwaltet bei Cloudflare (Nameserver) | – |
| App, echt | Cloudflare, Worker `bingo` | https://bingo.scpisteundprosecco.de |
| App, Vorschau je Pull Request | Cloudflare, Worker `bingo` | `https://pr-<nummer>-bingo.scpisteundprosecco.workers.dev` |
| Datenbank, echt | Supabase, Projekt `bingo` in der Organisation `SCPP`, Region Frankfurt | – |
| Datenbank, Test | Supabase, Projekt `bingo-test` in der Organisation `SCPP Test`, Region Frankfurt | – |
| Mailversand (Anmelde-Mails beider Datenbanken) | Resend, Region Irland (EU) gewählt | Absender `Bingo <bingo@scpisteundprosecco.de>` |
| Prüfungen | GitHub, `.github/workflows/pruefungen.yml` | bei jedem Pull Request und auf `main` |
| Vorschau | GitHub, `.github/workflows/vorschau.yml` | bei jedem Pull Request |
| Veröffentlichen | GitHub, `.github/workflows/veroeffentlichen.yml` | nach grünen Prüfungen auf `main` |

Die Hauptadresse `scpisteundprosecco.de` bleibt frei für die Vereinsseite (#24).

## Wie Änderungen ins Internet kommen

1. **Pull Request:** GitHub bringt neue Datenbankänderungen (Migrationen im Ordner `supabase/migrations`) in die **Testdatenbank**, baut die App mit den Werten der Testdatenbank und lädt sie als Vorschau hoch. Die Vorschau-Adresse bleibt für den Pull Request gleich und zeigt immer den letzten Stand. Die echte App und die echte Datenbank bleiben unberührt.
2. **Übernehmen in `main`:** Sobald die Prüfungen für den neuen Stand grün sind, bringt GitHub die Datenbankänderungen in die **echte Datenbank** und veröffentlicht danach die App unter `bingo.scpisteundprosecco.de`. Das dauert wenige Minuten. Schlagen die Prüfungen fehl, wird nichts veröffentlicht.

Vorschauen sind für alle erreichbar, die die Adresse kennen; sie zeigen nur Testdaten.

## Zugangsschlüssel

Alle Schlüssel trägt Sebastian selbst ein; sie stehen nur bei den Diensten und als Geheimnisse bei GitHub, nie im Repo. Die Vorlage `.env.example` enthält nur erfundene Werte.

GitHub hat zwei **Umgebungen** (Sammlungen von Geheimnissen): `preview` für Vorschauen und `production` für das Veröffentlichen. `production` gibt GitHub nur an Abläufe auf `main` heraus; eine Vorschau kommt so nie an die echte Datenbank und nie an die Adresse `scpisteundprosecco.de` mit ihren Einträgen. Was bleibt: Der Cloudflare-Token der Vorschau könnte technisch auch die echte App austauschen (Cloudflare trennt das Hochladen einer Vorschau nicht vom Veröffentlichen). Das verhindern die Tests in `tests/unit/betrieb.test.ts` und die Prüfung jedes Pull Requests.

| Geheimnis | Wo bei GitHub | Woher | Wofür |
|---|---|---|---|
| `CLOUDFLARE_API_TOKEN` | je Umgebung, zwei verschiedene | Cloudflare, Schritt A7 (`preview`) und A8 (`production`) | App hochladen; nur der von `production` darf Einträge der Adresse ändern |
| `CLOUDFLARE_ACCOUNT_ID` | Repository | Cloudflare, Schritt A6 | App hochladen |
| `SUPABASE_DB_URL` | je Umgebung | Supabase, Schritt B4 | Datenbankänderungen übertragen; geheim, kommt nie in die App |
| `VITE_SUPABASE_URL` | je Umgebung | Supabase, Schritt B5 | Adresse der Datenbank für die App; öffentlich |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | je Umgebung | Supabase, Schritt B5 | öffentlicher Schlüssel für die App (früher „anon key“); die Rechte prüft die Datenbank selbst |

Der geheime Supabase-Schlüssel (`secret` bzw. früher `service_role`) wird nirgends eingetragen.

Für den Mailversand gibt es zwei Resend-Schlüssel, `bingo` und `bingo-test`. Sie stehen nur in den Mail-Einstellungen des jeweiligen Supabase-Projekts, nicht bei GitHub, und dürfen nur Mails von `scpisteundprosecco.de` verschicken („Sending access“).

## Einrichten (einmalig)

Die Bezeichnungen der Knöpfe sind die vom Dezember 2026; die Dienste ändern sie gelegentlich. Die KI begleitet jeden Schritt im Chat.

**A. Cloudflare** (kostenlos, keine Zahlungsart nötig)

1. Konto anlegen unter https://dash.cloudflare.com/sign-up.
2. „Domain hinzufügen“ (bzw. „Onboard a domain“): `scpisteundprosecco.de`, Tarif „Free“. Am Ende zeigt Cloudflare zwei Nameserver (Namen wie `xyz.ns.cloudflare.com`).
3. Bei INWX: unter „Domains“ die Adresse wählen, „Nameserver“ auf „Externe Nameserver“ stellen und die beiden von Cloudflare eintragen. Ist bei INWX DNSSEC eingeschaltet, vorher ausschalten.
4. Warten, bis Cloudflare per Mail meldet, dass die Adresse aktiv ist (Minuten bis 24 Stunden).
5. Links „Workers & Pages“ öffnen. Fragt Cloudflare nach einer „workers.dev subdomain“, einen Namen ohne Personennamen wählen; sonst steht rechts unter „Subdomain“ ein vorgeschlagener, der sich dort ändern lässt. Gewählt: `scpisteundprosecco` (03.12.2026).
6. „Erstellen“ → „Worker“ → „Hello World“ → Name `bingo` → „Bereitstellen“. Danach im Worker `bingo` → „Einstellungen“ → „Domains und Routen“ → „Vorschau-URLs“ einschalten. (Die Vorschau braucht einen vorhandenen Worker; die erste Veröffentlichung ersetzt „Hello World“ durch Bingo. Bis dahin zeigt `bingo.scpisteundprosecco.workers.dev` „Hello World“; danach ist diese Adresse aus.) Auf der Übersicht von „Workers & Pages“ steht rechts die **Account ID**: kopieren.
7. **Token für Vorschauen:** Oben rechts aufs Profil → „Profil“ → „API-Token“ → „Token erstellen“ → ganz unten „Benutzerdefiniertes Token erstellen“. Name `bingo-vorschau`. Berechtigung: „Konto“ → „Workers-Skripte“ → „Bearbeiten“. Kontoressourcen: das eigene Konto. Keine Zonen. „Weiter zur Übersicht“ → „Token erstellen“ → den Token kopieren; er wird nur einmal angezeigt.
8. **Token fürs Veröffentlichen:** wieder „Token erstellen“ → Vorlage „Cloudflare Workers bearbeiten“. Name `bingo-veroeffentlichen`. Bei „Kontoressourcen“ das eigene Konto, bei „Zonenressourcen“ „Bestimmte Zone“ → `scpisteundprosecco.de`. Unter „Berechtigungen“ eine Zeile ergänzen: „Zone“ → „DNS“ → „Bearbeiten“ (damit Cloudflare die Unteradresse `bingo` selbst anlegen kann). „Weiter zur Übersicht“ → „Token erstellen“ → kopieren.

**B. Supabase** (kostenlos)

1. Konto anlegen unter https://supabase.com/dashboard.
2. Organisation `SCPP`, Tarif „Free“, darin ein Projekt `bingo`, Region „Central EU (Frankfurt)“. Das Datenbank-Passwort mit „Generate a password“ erzeugen und im Passwort-Manager speichern.
3. Eine zweite Organisation `SCPP Test`, Tarif „Free“, darin ein Projekt `bingo-test`, ebenfalls Frankfurt, eigenes Passwort. (Zwei Organisationen, damit die bezahlte Stufe im Urlaub nur für die echte Datenbank gilt; ein kostenloses Konto darf zwei Projekte haben.)
4. Je Projekt oben „Connect“ → „Session pooler“ → die Verbindungsadresse kopieren (beginnt mit `postgresql://postgres.`) und darin `[YOUR-PASSWORD]` durch das Passwort aus Schritt 2 bzw. 3 ersetzen. Das ist `SUPABASE_DB_URL`.
5. Je Projekt unter „Project Settings“ → „API Keys“ den **Publishable key** (beginnt mit `sb_publishable_`) und unter „Data API“ die **Project URL** kopieren. Gemeint ist nur die Grundadresse `https://<kennung>.supabase.co`, ohne `/rest/v1` und ohne Schrägstrich am Ende; mit einer anderen Adresse bricht das Bauen der App mit einer Meldung ab (seit #3).

**C. GitHub** (im Repo `sebivtt/bingo` unter „Settings“)

1. „Environments“ → „New environment“ → Name `preview` → „Configure environment“. Unten „Add environment secret“ für die drei Werte von `bingo-test` (`SUPABASE_DB_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) und `CLOUDFLARE_API_TOKEN` mit dem Token aus Schritt A7.
2. „Environments“ → „New environment“ → Name `production`. Bei „Deployment branches and tags“ „Selected branches and tags“ wählen und `main` hinzufügen. Dann dieselben vier Geheimnisse: die drei Werte von `bingo` und `CLOUDFLARE_API_TOKEN` mit dem Token aus Schritt A8.
3. „Secrets and variables“ → „Actions“ → „New repository secret“: `CLOUDFLARE_ACCOUNT_ID` (Schritt A6).

Danach den Ablauf „Vorschau“ eines offenen Pull Requests neu starten („Actions“ → Lauf → „Re-run jobs“).

**D. Mailversand mit Resend** (kostenlos, keine Zahlungsart nötig; eingerichtet mit #22)

1. Konto anlegen unter https://resend.com/signup.
2. Links „Domains“ → „Add domain“: `scpisteundprosecco.de`, Region „Ireland (eu-west-1)“. Resend zeigt danach die nötigen Einträge (Schlüssel unter `resend._domainkey`, Absenderprüfung unter `send`).
3. Unter „DNS Records“ „Auto configure“ (mit Cloudflare-Wolke) wählen, bei Cloudflare anmelden und die Änderungen bestätigen; Resend legt die Einträge dann selbst an. Nur falls das scheitert: „Manual setup“ und je Eintrag bei Cloudflare → `scpisteundprosecco.de` → „DNS“ → „Datensätze“ → „Datensatz hinzufügen“: Typ, Name, Inhalt (und bei MX die Priorität) genau wie bei Resend. Den Namen ohne `.scpisteundprosecco.de` eingeben, Cloudflare ergänzt ihn. Danach in jedem Fall von Hand den DMARC-Eintrag anlegen, den „Auto configure“ nicht mitbringt: Typ `TXT`, Name `_dmarc`, Inhalt `v=DMARC1; p=none;`. Er hilft, dass iCloud und andere die Mails nicht als Spam einordnen.
4. Bei Resend „Verify DNS Records“ drücken und warten, bis die Adresse „Verified“ ist (Minuten bis einige Stunden).
5. Links „API Keys“ → „Create API Key“: Name `bingo-test`, Permission „Sending access“, Domain `scpisteundprosecco.de` → „Add“ → den Schlüssel kopieren (beginnt mit `re_`, wird nur einmal angezeigt) und gleich in Schritt 6 eintragen. Danach dasselbe mit Name `bingo` für das echte Projekt.
6. Je Supabase-Projekt (`bingo-test` mit dem Schlüssel `bingo-test`, `bingo` mit dem Schlüssel `bingo`): „Authentication“ → „Emails“ → Reiter „SMTP Settings“ → „Enable custom SMTP“ einschalten und eintragen:

   | Feld | Wert |
   |---|---|
   | Sender email address | `bingo@scpisteundprosecco.de` |
   | Sender name | `Bingo` |
   | Host | `smtp.resend.com` |
   | Port number | `465` |
   | Minimum interval per user | `60` (unverändert) |
   | Username | `resend` |
   | Password | der Resend-Schlüssel des Projekts |

   „Save changes“.
7. Probe je Projekt: „Authentication“ → „Users“ → „Add user“ → „Send invitation“ → die eigene Mail-Adresse. Die Mail „You have been invited“ kommt von „Bingo“ im Posteingang an (in iCloud prüfen: nicht im Ordner „Werbung“ bzw. „Junk“). Den Link darin nicht öffnen; Einladungen nutzt die App nicht. Bei Resend unter „Emails“ steht die Mail als „Delivered“. Danach den Probe-Nutzer im Projekt `bingo` wieder löschen (Zeile → „…“ → „Delete user“), damit die echte Datenbank leer bleibt.
8. **Anmelde-Mail und Rückweg in die App** (mit #3), je Supabase-Projekt. Von Hand, weil GitHub keinen Supabase-Zugangsschlüssel hat (`docs/entscheidungen.md`, „Mailversand (#22)“, KI Nr. 5). Dieselben Werte gelten für die lokale Datenbank (`supabase/config.jsonc`); ein Test meldet, wenn beide auseinanderlaufen.
   1. „Authentication“ → „Emails“ → Reiter „Templates“ → „Confirm sign up“:
      - „Subject“: `Dein Pisten-Bingo-Code: {{ .Token }}` (seit #38; vorher „Bingo“. Ändert sich Betreff oder Datei, diesen Schritt 1 in beiden Projekten wiederholen.)
      - „Body“: oben auf die Ansicht **„Source“** umschalten (dort steht Text mit Zeichen wie `<p>`), alles darin löschen und den ganzen Inhalt der Datei `supabase/templates/anmelde-code.html` einfügen. Auf GitHub: Datei öffnen → oben rechts „Copy raw file“. Die Zeichen wie `<p>` müssen mit hinein, sonst steht die Mail in einer Zeile.
      - „Save changes“. Dann dasselbe bei „Magic link“. Neue Konten bekommen die erste Vorlage, bestehende die zweite; beide sind gleich.
   2. „Authentication“ → „Sign In / Providers“ → Zeile „Email“ anklicken; rechts im geöffneten Bereich „Email OTP Expiration“ auf `3600` (Sekunden, eine Stunde) und „Email OTP Length“ auf `6`. „Save“.
   3. „Authentication“ → „URL Configuration“: Im Projekt `bingo` ist „Site URL“ `https://bingo.scpisteundprosecco.de`, keine weiteren „Redirect URLs“. Im Projekt `bingo-test` ist „Site URL“ `http://localhost:5173` und unter „Redirect URLs“ steht `https://pr-*-bingo.scpisteundprosecco.workers.dev/**`. Der Link in der Mail führt so zur Vorschau zurück, von der aus der Code angefordert wurde; eine Adresse, die hier nicht steht, ersetzt Supabase durch die „Site URL“.
   4. Probe im Projekt `bingo-test` über die Vorschau eines Pull Requests: Code anfordern; die Mail „Dein Pisten-Bingo-Code: …“ kommt an, Code und Link führen in die App.

## Mailversand: Grenzen und Einstellungen

Supabase verschickt die Anmelde-Mails (#3) nicht selbst, sondern über Resend, weil der eingebaute Versand von Supabase nur wenige Mails je Stunde und nur an Mitglieder der Organisation erlaubt. Text der Mail: Schritt D8.

- **Resend, kostenlose Stufe:** 100 Mails am Tag und 3.000 im Monat für beide Projekte zusammen, bis zu drei eigene Adressen (genutzt: `scpisteundprosecco.de`). Die Liste der verschickten Mails (mit Empfänger-Adresse) hält Resend 30 Tage vor, und zwar in den USA. Als Versandregion ist Irland gewählt; ob jede Mail tatsächlich von dort abgeht, ist nicht nachgeprüft. Sebastian hat das am 04.12.2026 für NFA-03 hingenommen (#22).
- **Supabase:** je Projekt höchstens 30 Mails pro Stunde (einstellbar unter „Authentication“ → „Rate Limits“ → „Rate limit for sending emails“) und je Mail-Adresse höchstens eine Mail pro Minute. Für eine Gruppe, die sich zum Urlaubsbeginn gleichzeitig anmeldet, reicht das; melden sich mehr als 30 Personen in einer Stunde an, den Wert vorübergehend erhöhen, höchstens bis 100: Die 100 Mails am Tag von Resend teilen sich beide Projekte, und auch erneut angeforderte Mails zählen mit.
- **Antworten** auf die Mails kommen nirgends an: Für `bingo@scpisteundprosecco.de` gibt es kein Postfach.
- **Einträge bei Cloudflare:** Resend nutzt die Unteradresse `send.scpisteundprosecco.de` und den Schlüsseleintrag `resend._domainkey`. Die Hauptadresse bleibt für ein späteres Vereinspostfach frei (#24); ein solches braucht eigene Einträge, und der SPF-Eintrag von Resend stört es nicht.
- Die lokale Datenbank auf dem Mac verschickt keine echten Mails; sie landen in einem Test-Postfach unter http://127.0.0.1:54324 (`docs/entscheidungen.md`, „Anmeldung (#3)“).
- Die App sperrt „Neuen Code schicken“ 60 Sekunden lang, passend zur Grenze von Supabase je Mail-Adresse. Fordert jemand kurz nacheinander auf zwei Geräten einen Code an, erscheint auf dem zweiten der Hinweis, es in einer Minute noch einmal zu versuchen.

## Die App auf dem iPhone

In Safari die Adresse öffnen (echt oder Vorschau) → Teilen-Knopf → „Zum Home-Bildschirm“ → „Hinzufügen“. Auf dem Home-Bildschirm steht dann „Pisten-Bingo“ mit dem weißen Berg auf Blauviolett; die App öffnet ohne Adressleiste. Eine Vorschau auf dem Home-Bildschirm bleibt beim Stand ihres Pull Requests und kann danach wieder gelöscht werden.

## Eingeschlafenes Supabase-Projekt wecken

Kostenlose Supabase-Projekte schlafen nach einer Woche ohne Nutzung ein. Dann scheitert die Vorschau oder das Veröffentlichen beim Schritt „Datenbankänderungen …“, und die App erreicht ihre Daten nicht.

1. https://supabase.com/dashboard öffnen und das Projekt wählen (`bingo-test` oder `bingo`). Es ist als „Paused“ markiert.
2. „Restore project“ drücken und warten, bis es wieder „Healthy“ ist (einige Minuten).
3. Den gescheiterten Lauf bei GitHub neu starten („Actions“ → Lauf → „Re-run jobs“).

Nach 90 Tagen Schlaf lässt sich ein Projekt nicht mehr wecken, nur noch herunterladen. Schliefe die echte Datenbank etwa ab Mitte Dezember, endete diese Frist schon im Urlaub. Deshalb die echte Datenbank spätestens Anfang Februar 2027 wecken und bis zum Urlaub nutzen.

## Bezahlte Stufe im Urlaubsmonat

Nur bei Bedarf (NFA-02), z. B. wenn der Speicher für Fotos und Videos knapp wird. Die Stufe „Pro“ kostet rund 25 $ im Monat, schläft nicht ein und hat viel mehr Speicher.

**Buchen:** Supabase → Organisation `SCPP` → „Billing“ → „Change subscription plan“ → „Pro“; Zahlungsart eintragen. Nur `SCPP`, nie `SCPP Test`.

**Kündigen** nach dem Urlaub: Supabase → Organisation `SCPP` → „Billing“ → „Change subscription plan“ → „Free“. Das geht nur, wenn die Daten wieder in die kostenlose Stufe passen (rund 1 GB Speicher); Beweise werden 30 Tage nach Spielende gelöscht (Entscheidung vom 03.12.2026, Nr. 16), danach passt es in der Regel. Abgerechnet wird anteilig.

Cloudflare bleibt kostenlos.

## Ruhephase im Urlaub

Während des Urlaubs (ab 05.03.2027 bis zur Rückkehr) übernimmt Sebastian nur Pull Requests, die einen Fehler beheben. Jede Übernahme ändert die echte Datenbank und tauscht die App aus, während gespielt wird; neue Funktionen warten deshalb bis nach dem Urlaub.

## Konto auf Wunsch löschen

Bis es das Löschen in der App gibt (#27), löscht Sebastian ein Konto von Hand, wenn jemand darum bittet (Issue #3, F5):

1. https://supabase.com/dashboard → Projekt `bingo` → „Authentication“ → „Users“.
2. Oben im Suchfeld die Mail-Adresse der Person eingeben.
3. In ihrer Zeile „…“ → „Delete user“ → bestätigen.

Damit sind Mail-Adresse, Anmeldungen auf allen Geräten und der Anzeigename gelöscht, außerdem die Teilnahme an fremden Spielen, Einträge unter „Entfernt“ (#37) und **alle Spiele, die die Person angelegt hat, samt ihren Aufgaben, auch für ihre Mitspieler** (#32, #33). Was ein Konto später noch an Daten hat (Beweise), regeln die Issues dazu und ergänzen diesen Abschnitt.

## Wenn etwas schiefgeht

- **Vorschau scheitert bei „Vorschau-Adresse prüfen“:** Meist sind beim Worker die Vorschau-Adressen ausgeschaltet. Cloudflare → „Workers und Pages“ → `bingo` → „Einstellungen“ → „Domains und Routen“ → „Vorschau-URLs“ einschalten, dann den Lauf neu starten.
- **Vorschau oder Veröffentlichen scheitert beim Datenbankschritt:** meist schläft das Projekt (oben). Steht in der Meldung etwas von unbekannten Migrationen, hat ein nicht übernommener Pull Request die Testdatenbank verändert. Dann schreibt die KI eine SQL-Anweisung, die diese Änderung zurücknimmt, und Sebastian führt sie in Supabase im Projekt `bingo-test` unter „SQL Editor“ aus (nie in `bingo`).
- **Regel für Migrationen:** Eine Migration, die schon in einem Pull Request hochgeladen wurde, wird nicht mehr geändert, auch nicht im selben Pull Request; Korrekturen kommen als neue Migration dazu. Sonst hat die Testdatenbank den alten Stand, weil sie die Migration schon kennt, und die Vorschau zeigt etwas anderes als später die echte App.
- **Anmelde-Mail kommt nicht an:** Bei Resend unter „Emails“ nachsehen. Fehlt die Mail dort, kam sie nie bei Resend an. Meist ist dann eine Grenze erreicht (Abschnitt „Mailversand: Grenzen und Einstellungen“): bei Supabase 30 Mails pro Stunde oder eine Mail je Person und Minute (warten oder die Stundengrenze erhöhen), bei Resend 100 Mails am Tag (dann geht es am nächsten Tag weiter). Erst wenn keine Grenze erreicht sein kann: Schlüssel und Einstellungen aus Schritt D6 prüfen; ist der Schlüssel gelöscht oder falsch, bei Resend einen neuen anlegen und eintragen. Steht sie dort als „Bounced“ oder „Complained“, die Adresse prüfen; liegt sie im Spam, bei Cloudflare die Einträge aus Schritt D3 mit Resend vergleichen („Domains“ → `scpisteundprosecco.de`, alle grün?).
- **Veröffentlichen scheitert nach dem Datenbankschritt:** Die echte Datenbank ist schon neu, die App noch alt. Deshalb muss jede Datenbankänderung auch mit der bisherigen App funktionieren. Den Lauf neu starten; hilft das nicht, Issue anlegen.
