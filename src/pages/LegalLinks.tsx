// Impressum und Datenschutz stehen nur auf der Vereinsseite und gelten auch für Bingo (docs/entscheidungen.md,
// 2026-12-04 „Datenschutz und Impressum (#26)“). Dies ist die einzige Stelle mit den beiden Adressen.
const PRIVACY_URL = 'https://scpisteundprosecco.de/datenschutz';
const IMPRINT_URL = 'https://scpisteundprosecco.de/impressum';

/**
 * Die Links „Datenschutz · Impressum“ unten auf der Seite (Issue #26). Sie öffnen ein neues Fenster, damit Bingo mit
 * dem Eingetippten stehen bleibt; `noopener` verhindert, dass die fremde Seite das Bingo-Fenster steuern kann.
 */
export function LegalLinks() {
  return (
    <nav className="legal" aria-label="Rechtliches">
      <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
        Datenschutz
      </a>
      <span aria-hidden="true"> · </span>
      <a href={IMPRINT_URL} target="_blank" rel="noopener noreferrer">
        Impressum
      </a>
    </nav>
  );
}
