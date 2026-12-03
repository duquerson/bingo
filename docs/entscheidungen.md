# Entscheidungen

Was hier steht, ist entschieden. Neue Einträge kommen mit Datum unten dazu; bestehende werden nie geändert. Ersetzt ein Eintrag einen älteren, nennt er ihn.

## Geltende Grundsätze

- Plattform, Anmeldung, Betrieb: 03.12.2026, Punkte 1–4 und „Technik“.
- Arbeitsregeln: 03.12.2026, „Arbeitsweise“.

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
