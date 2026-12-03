# Regeln für die Entwicklung

Diese Regeln gelten für jede Änderung, egal ob von Menschen oder KI. Schlanke Fassung der Regeln aus `sebivtt/dpv-participant-management`, vereinbart am 03.12.2026 (`docs/entscheidungen.md`). Was ein Programm prüfen kann, prüft GitHub bei jeder Änderung automatisch, sobald es Code gibt; die übrigen Regeln sind mit „(Review)“ markiert.

## 1. Sprache

- **Code auf Englisch:** Namen von Variablen, Funktionen, Komponenten, Dateien, Tabellen und Feldern.
- **Erklärungen auf Deutsch:** Kommentare, Dokumentation, Commit-Nachrichten, Pull Requests, Texte in der App.
- Fachbegriffe nach dem Glossar am Ende von `docs/anforderungen.md`. Wer einen Fachbegriff zum ersten Mal im Code verwendet, hält den englischen Namen im Glossar fest. (Review)

## 2. Verständlichkeit

- **Kommentare erklären das Warum, nicht das Was.** (Review)
- **Jede exportierte Funktion und Komponente hat einen Doc-Kommentar:** ein Satz, was sie tut, dazu nicht offensichtliche Regeln oder Grenzfälle. (Review)
- Funktionen bleiben überschaubar; kein auskommentierter Code; kein `console.log` im App-Code; Fehler gezielt behandeln, nie still verschlucken. (automatisch per Linter: Funktionslänge, `console.log`, leere `catch`-Blöcke; auskommentierter Code und das Behandeln von Fehlern: Review)
- TypeScript im strengen Modus; `any` und Unterdrückungen nur mit Begründung im Kommentar. (automatisch)

## 3. Korrektheit und Tests

- **Jede fachliche Regel hat einen Test**, der sie in Alltagssprache benennt, z. B. `erste volle Reihe gewinnt`. (Review)
- **Erst der Test, dann der Code.** Ein neuer Test muss vor der Änderung fehlschlagen, und zwar aus dem richtigen Grund; ein leeres Gerüst darf davor stehen. Ändert ein Pull Request Code, kommen die Tests als eigener Commit vor dem Code, und die Beschreibung nennt dessen Kennung. *Code* ist jede Datei außer unter `docs/`, `tests/`, `.github/ISSUE_TEMPLATE/` und außer `*.md`. (Review)
- **Bestehende Tests werden nur geändert oder gelöscht, wenn sich die zugehörige Anforderung geändert hat**, und der Pull Request nennt das. Schlägt ein alter Test fehl, wird der Code repariert, nicht der Test. Eine Prüfbedingung wird nie gelockert, um einen Lauf grün zu bekommen. (Review)
- **Rauchtest im Browser** für jede neue Seite und jede Seite mit neuen Bedienelementen, in der Größe eines iPhones und mit WebKit (der Browser-Technik von Safari). (Review)

## 4. Rechte und Datenschutz

- **Rechte prüft die Datenbank, nie nur die Oberfläche.** Jede Tabelle hat Zugriffsregeln (Row Level Security): Was nicht ausdrücklich erlaubt ist, ist verboten. (automatisch: ein Test meldet jede Tabelle ohne eingeschaltete Zugriffsregeln)
- **Neue Daten → Rechte sofort klären:** Wer neue Tabellen oder Speicherorte einführt, legt im selben Pull Request fest und testet, wer sie sehen, anlegen, ändern und löschen darf; je Regel ein Test für den erlaubten und einen für den verbotenen Fall. (Review)
- **Mitspieler sehen nur Spiele, in denen sie selbst sind,** und deren Beweise. Mail-Adressen sieht niemand außer der Person selbst. (Tests je Spiel-Tabelle)
- **Beweise liegen in einem nicht öffentlichen Speicher** und sind nur über zeitlich begrenzte Links abrufbar. (Review)
- **Keine Schlüssel im Code.** Zugangsdaten stehen in `.env`-Dateien, die `.gitignore` heraushält; ins Repo kommen nur Vorlagen mit erkennbar erfundenen Werten (`.env.example`). Der öffentliche Schlüssel von Supabase (`anon key`) darf in die App, der geheime (`service_role`) nie. (Review)
- Keine echten Personendaten, Fotos oder Videos in Tests oder Testdaten. (Review)

## 5. Abhängigkeiten

- **Neue Pakete nur mit Begründung im Pull Request:** Wofür, warum nicht selbst gelöst, wird es gepflegt, welche Lizenz? (Review)
- Feste Fassungen in `package-lock.json`, nie von Hand bearbeitet. Pakete mit bekannten Sicherheitslücken blockieren die Übernahme. (automatisch, `npm audit`)
- Schriften, Symbole und Skripte kommen mit der App, nicht von fremden Servern. (Review)

## 6. Datenbank

- Änderungen am Datenmodell nur als Migration im Ordner von Supabase; Migrationen, die schon in `main` sind, werden nie geändert. (Review)
- Was zusammen gelingen oder scheitern muss, läuft in einer Transaktion (z. B. Abhaken und Bingo-Prüfung). Gleichzeitige Anfragen auf dasselbe Feld bekommen einen Test. (Review)

## 7. Pull Requests

- **Klein und thematisch:** ein Issue, ein Pull Request. (Review)
- **Nur grüne Pull Requests werden übernommen.** Alle Prüfungen auf GitHub müssen für den letzten Stand grün sein. (automatisch, sobald Sebastian den Zweigschutz einrichtet; sonst Review)
- Die Beschreibung folgt der Vorlage (`.github/pull_request_template.md`) und beginnt mit „Für Sebastian“: höchstens fünf Zeilen, was sich ändert, was er ansehen sollte und was offen ist. (Review)
- **Neue Regeln und Entscheidungen** stehen in `docs/entscheidungen.md`, mit Datum. Änderungen an `docs/anforderungen.md` nur mit Sebastians Zustimmung. (Review)

## 8. Die Pfadfinderregel

> Hinterlasse den Code besser, als du ihn vorgefunden hast.

Wer eine bestehende Funktion ändert, ergänzt dabei ihren Doc-Kommentar, entfernt toten Code daneben und schreibt einen Test, falls keiner existiert.
