# Gestaltung

Wie Pisten-Bingo aussieht (NFA-05, Issue #38). Vorlage ist die Vereinspräsentation „Saisonauftakt 2026/27“. Die Werte selbst (Farben, Schriften, Abstände, Größen von Logo, Bergkette und Kreisen) stehen nur in `src/index.css` (oberster Abschnitt); hier steht, wofür sie gedacht sind. Warum so: `docs/entscheidungen.md`, 2026-12-05 „Erscheinungsbild (#38)“.

## Farben

| Name im Code | Farbe | Wofür |
|---|---|---|
| `--violet` | Blauviolett `#616BF9` | Große Flächen: Startseite, Anmeldung, Kopfleiste, App-Symbol |
| `--violet-strong` | etwas dunkleres Blauviolett `#5560EE` | Knöpfe, Links, Rahmen der Eingabefelder |
| `--navy` | Nachtblau `#1E2050` | Schrift auf hellem Grund; Hintergrund in dunkler Darstellung |
| `--sun` | Sonnengelb `#F4C95D` | Hervorhebungen (nummerierte Kreise, Code in der Mail), immer mit nachtblauer Schrift |
| `--lavender` | Lavendel `#C9CBF5` | Trennlinien, hintere Bergkette; Links in dunkler Darstellung |
| `--snow` | fast Weiß `#F5F6FF` | Grund der Arbeitsbildschirme in heller Darstellung |
| `--white` | Weiß | Karten (hell), Eingabefelder, Schrift auf Blauviolett |
| `--navy-card` | `#2C2F6B` | Karten in dunkler Darstellung |
| `--error-on-light`, `--error-on-dark` | Rot | Fehlermeldungen |

Die Bildschirme nutzen nicht diese Farben direkt, sondern Rollen (`--color-page`, `--color-card`, `--color-text`, `--color-link`, `--color-line`, `--color-error`). Die dunkle Darstellung tauscht nur die Rollen; sie folgt der Einstellung des iPhones.

Wo die Farbe nicht aus `src/index.css` kommen kann (`index.html`, `public/manifest.webmanifest`, `public/icon.svg`, Anmelde-Mail), steht derselbe Wert; ein Test (`tests/unit/gestaltung.test.ts`) meldet Abweichungen.

## Bildschirme

- **Blauviolette Seiten:** Startseite ohne Anmeldung, Code, Name, Meldungen beim Start. Oben Logo und „Pisten-Bingo“, darunter der Inhalt auf einer Karte, unten die Bergkette. Auch in dunkler Darstellung blauviolett; nur die Karte wird dunkel. Baustein: `BrandScreen` in `src/pages/Layout.tsx`.
- **Arbeitsbildschirme:** alles nach der Anmeldung. Blauvioletter Kopf mit „Pisten-Bingo“, darunter heller Grund (dunkel: Nachtblau) mit Karten. Baustein: `WorkScreen`. In „Meine Spiele“ ist jedes Spiel eine Karte zum Antippen, Titel in Anton; „Zurück“ steht klein oben links.
- **Brett (#33):** ohne Karte über die ganze Breite, jedes Feld ein weißes (dunkel: nachtblaues) Kästchen, das Freifeld Sonnengelb mit „Frei“. In der Ecke oben rechts kleine Zeichen für die Nachweise (Kamera, Filmkamera, Person mit Haken) in Schriftfarbe; sie werden kleiner, statt aus dem Feld zu ragen. Das Fenster eines Felds ist eine Karte über der abgedunkelten Seite. Nach dem Start (#6) sind erledigte Felder ebenfalls sonnengelb, mit einem Haken oben links; über dem Brett steht „8 von 25 erledigt“, und in der Mitspielerliste sind die anderen Namen unterstrichen zum Antippen.

## Schriften

- Überschriften und der Name „Pisten-Bingo“: **Anton**, mit der App ausgeliefert (Paket `@fontsource/anton`, Lizenz OFL), nie von einem fremden Server. Bis sie geladen ist, steht die Systemschrift.
- Übriger Text: die Systemschrift des Geräts.
- Überschriften auf Karten (z. B. die Frage nach dem Namen) ebenfalls in Anton.
- Schriftgrößen in `rem`: Auf dem iPhone folgt die Grundschrift der Einstellung „Textgröße“. Seitliche Abstände und die beiden großen Titel wachsen nur bis zu einem Anteil der Bildschirmbreite mit (`--gutter`, `--size-brand-title`, `--size-page-title`), damit bei großer Schrift auch auf dem iPhone SE Platz für den Inhalt bleibt. Lange Wörter werden getrennt.

## Formen

- Karten mit runden Ecken; Knöpfe und Felder mit kleineren Rundungen.
- Nummerierte Kreise in Sonnengelb für Schritte (z. B. Anmeldung 1–3); ebenso das Freifeld in der kleinen Brettvorschau.
- Kleine, gesperrte Großbuchstaben über Abschnitten (Baustein `Eyebrow`).
- Bergkette nur als unterer Abschluss blauvioletter Seiten, nie hinter Text.

## Lesbarkeit

- Jeder Text erfüllt WCAG AA (Kontrast 4,5 : 1, große Schrift 3 : 1), hell und dunkel. Ein Test prüft alle Seiten (`tests/e2e/gestaltung.spec.ts`, V1).
- Weiß auf Blauviolett erreicht nur 4,2 : 1, also nur in großer Schrift (ab 24 px, fett ab 18,66 px). Kleinerer Text auf blauvioletten Seiten steht deshalb auf der Karte; Knöpfe nutzen das dunklere `--violet-strong` (4,9 : 1).
- Auf Gelb immer Nachtblau. Links nie auf Lavendel (nur 3,1 : 1).

## Logo

Das Logo des Vereins ist genau eine Datei: `public/logo.svg`, weiß, weil es auf Blauviolett steht. Bis die echte Datei da ist, steht dort ein nachgezeichneter Platzhalter. Zum Austausch nur diese Datei ersetzen (als SVG mit demselben Namen). Kommt das Logo nur als PNG, braucht es zusätzlich eine Zeile in `src/pages/Layout.tsx`.

Das App-Symbol (`public/icon.svg`, weißer Berg auf Blauviolett) bleibt auch nach dem Austausch. Nach jeder Änderung daran: `npm run icons`.
