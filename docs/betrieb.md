# Betrieb

Wo Bingo im Internet läuft, wie Änderungen dorthin kommen und was Sebastian im Betrieb tun muss. Eingerichtet mit #21; warum so: `docs/entscheidungen.md`, Eintrag „Betrieb (#2, #21)“.

## Wo was läuft

| Was | Wo | Adresse |
|---|---|---|
| Internet-Adresse `scpisteundprosecco.de` | gekauft bei INWX (Rechnung jährlich), verwaltet bei Cloudflare (Nameserver) | – |
| App, echt | Cloudflare, Worker `bingo` | https://bingo.scpisteundprosecco.de |
| App, Vorschau je Pull Request | Cloudflare, Worker `bingo` | `https://pr-<nummer>-bingo.scpisteundprosecco.workers.dev` |
| Datenbank, echt | Supabase, Projekt `bingo` in der Organisation `SCPP`, Region Frankfurt | – |
| Datenbank, Test | Supabase, Projekt `bingo-test` in der Organisation `SCPP Test`, Region Frankfurt | – |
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
5. Je Projekt unter „Project Settings“ → „API Keys“ den **Publishable key** (beginnt mit `sb_publishable_`) und unter „Data API“ die **Project URL** (endet auf `.supabase.co`) kopieren.

**C. GitHub** (im Repo `sebivtt/bingo` unter „Settings“)

1. „Environments“ → „New environment“ → Name `preview` → „Configure environment“. Unten „Add environment secret“ für die drei Werte von `bingo-test` (`SUPABASE_DB_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) und `CLOUDFLARE_API_TOKEN` mit dem Token aus Schritt A7.
2. „Environments“ → „New environment“ → Name `production`. Bei „Deployment branches and tags“ „Selected branches and tags“ wählen und `main` hinzufügen. Dann dieselben vier Geheimnisse: die drei Werte von `bingo` und `CLOUDFLARE_API_TOKEN` mit dem Token aus Schritt A8.
3. „Secrets and variables“ → „Actions“ → „New repository secret“: `CLOUDFLARE_ACCOUNT_ID` (Schritt A6).

Danach den Ablauf „Vorschau“ eines offenen Pull Requests neu starten („Actions“ → Lauf → „Re-run jobs“).

## Die App auf dem iPhone

In Safari die Adresse öffnen (echt oder Vorschau) → Teilen-Knopf → „Zum Home-Bildschirm“ → „Hinzufügen“. Auf dem Home-Bildschirm steht dann „Bingo“ mit Symbol; die App öffnet ohne Adressleiste. Eine Vorschau auf dem Home-Bildschirm bleibt beim Stand ihres Pull Requests und kann danach wieder gelöscht werden.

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

## Wenn etwas schiefgeht

- **Vorschau scheitert bei „Vorschau-Adresse prüfen“:** Meist sind beim Worker die Vorschau-Adressen ausgeschaltet. Cloudflare → „Workers und Pages“ → `bingo` → „Einstellungen“ → „Domains und Routen“ → „Vorschau-URLs“ einschalten, dann den Lauf neu starten.
- **Vorschau oder Veröffentlichen scheitert beim Datenbankschritt:** meist schläft das Projekt (oben). Steht in der Meldung etwas von unbekannten Migrationen, hat ein nicht übernommener Pull Request die Testdatenbank verändert. Dann schreibt die KI eine SQL-Anweisung, die diese Änderung zurücknimmt, und Sebastian führt sie in Supabase im Projekt `bingo-test` unter „SQL Editor“ aus (nie in `bingo`).
- **Regel für Migrationen:** Eine Migration, die schon in einem Pull Request hochgeladen wurde, wird nicht mehr geändert, auch nicht im selben Pull Request; Korrekturen kommen als neue Migration dazu. Sonst hat die Testdatenbank den alten Stand, weil sie die Migration schon kennt, und die Vorschau zeigt etwas anderes als später die echte App.
- **Veröffentlichen scheitert nach dem Datenbankschritt:** Die echte Datenbank ist schon neu, die App noch alt. Deshalb muss jede Datenbankänderung auch mit der bisherigen App funktionieren. Den Lauf neu starten; hilft das nicht, Issue anlegen.
