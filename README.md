# Bingo

Eine Bingo-App für den Skiurlaub mit Freunden: Ein Ersteller legt ein Brett mit Aufgaben an (z. B. „Kopfstand mit Skiern“) und lädt Mitspieler per Link ein. Wer eine Aufgabe schafft, hakt sie ab, je nach Feld mit Foto, Video, Bestätigung durch einen Mitspieler oder ohne Nachweis. Wer zuerst eine volle Reihe hat, gewinnt.

Die App ist eine Web-App, die man auf dem iPhone als Symbol auf den Home-Bildschirm legt.

## Stand

Vorklärung abgeschlossen (03.12.2026). Technisches Grundgerüst steht (#1): leere Startseite, lokale Datenbank, automatische Prüfungen. Betrieb eingerichtet (#21): App unter https://bingo.scpisteundprosecco.de, Vorschau je Pull Request (`docs/betrieb.md`). Mailversand über Resend mit Absender `bingo@scpisteundprosecco.de` (#22). Anmeldung mit Code oder Link per Mail und Anzeigename (#3). Erscheinungsbild im Vereinsstil, Name „Pisten-Bingo“ (#38). „Meine Spiele“, Spiel anlegen, ändern und löschen (#32). Brett füllen: Aufgaben, Stichwort und Nachweis je Feld (#33). Einladen und Beitreten per Link oder Code (#36). Mitspieler verwalten (#37). Spiel starten und Felder ohne Nachweis abhaken (#6). Ziel: fertig bis **19.02.2027**, Meilenstein „Skiurlaub 2027“ auf GitHub.

## Wo was steht

- `docs/anforderungen.md`: was die App können muss
- `docs/entscheidungen.md`: was warum entschieden ist
- `docs/gestaltung.md`: Farben, Schriften, Formen, Lesbarkeit
- `docs/betrieb.md`: wo die App läuft, Schlüssel, Einrichten, Mailversand, Wecken, bezahlte Stufe
- `CLAUDE.md` und `CONTRIBUTING.md`: Arbeitsregeln
- `.claude/skills/`: Handgriffe für Claude Code (`grill-me`, `issue-anlegen`, `vorschau`)

## App lokal auf dem Mac starten

Freiwillig: Ausprobieren geht einfacher über die Vorschau-Adresse jedes Pull Requests auf dem iPhone (`docs/betrieb.md`). Jeder Schritt ist genau ein Befehl im Programm „Terminal“.

**Einmalig vorbereiten**

Voraussetzung: [Homebrew](https://brew.sh/) und [Docker Desktop](https://www.docker.com/products/docker-desktop/) sind installiert.

1. Docker Desktop öffnen (Programme-Ordner) und warten, bis oben in der Menüleiste der Wal ruhig steht. Die lokale Datenbank läuft in Docker.
2. Node.js installieren (das Werkzeug, mit dem die App gebaut wird). Danach erscheinen einige Zeilen und am Ende wieder die Eingabezeile:
   ```bash
   brew install node
   ```
3. In den Ordner des Projekts wechseln (Pfad anpassen, falls das Projekt woanders liegt):
   ```bash
   cd ~/Entwicklung/Bingo
   ```
4. Die Pakete der App laden. Am Ende steht „found 0 vulnerabilities“:
   ```bash
   npm install
   ```

**Jedes Mal**

1. Die lokale Datenbank starten. Beim ersten Mal dauert das einige Minuten; am Ende steht eine Liste mit Adressen wie `http://127.0.0.1:54321`:
   ```bash
   npm run db:start
   ```
2. Der App sagen, wo die lokale Datenbank ist. Der Befehl schreibt die Datei `.env.local` und zeigt nichts an:
   ```bash
   npx supabase status -o env --override-name api.url=VITE_SUPABASE_URL --override-name auth.publishable_key=VITE_SUPABASE_PUBLISHABLE_KEY | grep ^VITE_ > .env.local
   ```
3. Die App starten. Danach steht dort eine Adresse wie `http://localhost:5173/`:
   ```bash
   npm run dev
   ```
4. Die Adresse im Browser öffnen. Zu sehen ist die blauviolette Startseite mit der Überschrift „Pisten-Bingo“ und dem Feld „Deine Mail-Adresse“. Die Mail mit dem Code kommt nicht wirklich an, sondern liegt im Test-Postfach unter http://127.0.0.1:54324.
5. Zum Beenden im Terminal `ctrl` + `C` drücken, dann die Datenbank stoppen:
   ```bash
   npm run db:stop
   ```

**Tests lokal ausführen** (für die Entwicklung; GitHub macht das bei jedem Pull Request ohnehin)

- `npm run typecheck`, `npm run lint`: Typprüfung und Linter
- `npm test`: Tests mit Vitest, darunter die Prüfung der Zugriffsregeln (braucht `npm run db:start`)
- `npx playwright install webkit`, dann `npm run test:e2e`: Rauchtests mit WebKit in iPhone-Größe (braucht ebenfalls `npm run db:start`)
- `npm run icons`: erzeugt die PNG-Symbole neu aus `public/icon.svg`
