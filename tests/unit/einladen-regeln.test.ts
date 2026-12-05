// Regeln zum Einladen und Beitreten ohne Datenbank (Issue #36, Szenarien E1, E2, E4, E6; Akzeptanzkriterium zum Code).
import { describe, expect, it } from 'vitest';
import {
  codeFromPath,
  inviteLine,
  inviteLink,
  isCodeFormat,
  nameTakenText,
  normalizeCode,
  shareText,
} from '../../src/lib/inviteRules';

describe('Code', () => {
  it('besteht aus 6 Großbuchstaben und Ziffern', () => {
    expect(isCodeFormat('K7M3PX')).toBe(true);
    expect(isCodeFormat('K7M3P')).toBe(false);
    expect(isCodeFormat('K7M3PXA')).toBe(false);
    expect(isCodeFormat('K7M-PX')).toBe(false);
  });

  it('enthält keine leicht verwechselbaren Zeichen (0/O, 1/I)', () => {
    for (const code of ['K7M3P0', 'K7M3PO', 'K7M3P1', 'K7M3PI']) expect(isCodeFormat(code)).toBe(false);
  });

  it('E4 Groß-/Kleinschreibung ist bei der Eingabe egal', () => {
    expect(normalizeCode('k7m3px')).toBe('K7M3PX');
    expect(isCodeFormat(normalizeCode('k7m3px'))).toBe(true);
  });

  it('Leerzeichen am Rand und in der Mitte (z. B. aus der Zwischenablage) stören nicht', () => {
    expect(normalizeCode('  k7m 3px ')).toBe('K7M3PX');
  });
});

describe('Link', () => {
  it('führt zur Einladungsseite mit dem Code', () => {
    expect(inviteLink('https://bingo.scpisteundprosecco.de', 'K7M3PX')).toBe(
      'https://bingo.scpisteundprosecco.de/einladung/K7M3PX',
    );
  });

  it('der Code steht in der Adresse eines Einladungslinks', () => {
    expect(codeFromPath('/einladung/K7M3PX')).toBe('K7M3PX');
    expect(codeFromPath('/einladung/k7m3px')).toBe('K7M3PX');
    expect(codeFromPath('/einladung/K7M3PX/')).toBe('K7M3PX');
  });

  it('ein kaputter Link (z. B. abgeschnitten) gibt einen ungültigen Code statt eines Absturzes (Prüfung, Befund 1)', () => {
    for (const path of ['/einladung/%', '/einladung/%E0%A4%A']) {
      expect(() => codeFromPath(path)).not.toThrow();
      expect(isCodeFormat(codeFromPath(path) ?? '')).toBe(false);
    }
  });

  it('andere Adressen sind kein Einladungslink', () => {
    expect(codeFromPath('/')).toBeNull();
    expect(codeFromPath('/einladung/')).toBeNull();
    expect(codeFromPath('/spiel/K7M3PX')).toBeNull();
  });
});

describe('Texte', () => {
  it('E1 Text im Teilen-Menü wie im Beispiel', () => {
    expect(shareText('Skiurlaub 2027', 'https://bingo.scpisteundprosecco.de/einladung/K7M3PX', 'K7M3PX')).toBe(
      'Tritt meinem Bingo ‚Skiurlaub 2027‘ bei: https://bingo.scpisteundprosecco.de/einladung/K7M3PX – in der App: Code K7M3PX',
    );
  });

  it('E2 Einladungsseite mit Enddatum', () => {
    expect(inviteLine({ creatorName: 'Tom', title: 'Skiurlaub 2027', size: 5, endsOn: '2027-03-12' })).toBe(
      'Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5 · bis 12.03.',
    );
  });

  it('Einladungsseite ohne Enddatum ohne „bis …“', () => {
    expect(inviteLine({ creatorName: 'Tom', title: 'Skiurlaub 2027', size: 4, endsOn: null })).toBe(
      'Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 4×4',
    );
  });

  it('E6 Hinweis bei gleichem Namen', () => {
    expect(nameTakenText('Ben')).toBe('In diesem Spiel heißt schon jemand Ben. Möchtest du deinen Namen ändern?');
  });
});
