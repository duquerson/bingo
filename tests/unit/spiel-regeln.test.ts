// Regeln für ein Spiel ohne Datenbank (Issue #32, Szenarien A3, A8, V4, V5, G1, G2 und Akzeptanzkriterien).
import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZES,
  berlinToday,
  canHaveFreeCell,
  checkTitle,
  editableParts,
  gameStatus,
  isEndDateValid,
  NEW_GAME,
  sortGames,
  statusLabel,
  summaryLine,
  tasksNeeded,
  toggleProofType,
  withSize,
  type Game,
  type GameSettings,
} from '../../src/lib/gameRules';

const TOM = 'tom-id';
const ANNA = 'anna-id';

const settings: GameSettings = {
  title: 'Skiurlaub 2027',
  size: 5,
  freeCell: false,
  shufflePerPlayer: true,
  tasksVisibleBeforeStart: false,
  defaultProofTypes: ['none'],
  endsOn: null,
};

function game(overrides: Partial<Game> = {}): Game {
  return { ...settings, id: 'g', creatorId: TOM, startedAt: null, createdAt: '2026-12-05T10:00:00Z', ...overrides };
}

// 5. Dezember 2026, 11 Uhr deutscher Zeit.
const NOW = new Date('2026-12-05T10:00:00Z');

describe('Titel', () => {
  it('V4 ein leerer Titel wird nicht gespeichert', () => {
    expect(checkTitle('')).toEqual({ ok: false, message: 'Bitte gib einen Titel ein.' });
    expect(checkTitle('   ')).toEqual({ ok: false, message: 'Bitte gib einen Titel ein.' });
  });

  it('V4 ein Titel mit mehr als 60 Zeichen wird nicht gespeichert', () => {
    expect(checkTitle('x'.repeat(61))).toEqual({ ok: false, message: 'Der Titel darf höchstens 60 Zeichen haben.' });
  });

  it('60 Zeichen sind erlaubt, Leerzeichen am Rand fallen weg', () => {
    expect(checkTitle(` ${'x'.repeat(60)} `)).toEqual({ ok: true, title: 'x'.repeat(60) });
  });

  it('ein Emoji zählt als ein Zeichen', () => {
    expect(checkTitle('⛷️'.repeat(60))).toEqual({ ok: true, title: '⛷️'.repeat(60) });
  });
});

describe('Größe und Freifeld', () => {
  it('Größen 3×3 bis 7×7 sind wählbar', () => {
    expect(BOARD_SIZES).toEqual([3, 4, 5, 6, 7]);
  });

  it('Freifeld nur bei ungerader Größe', () => {
    expect(BOARD_SIZES.filter(canHaveFreeCell)).toEqual([3, 5, 7]);
  });

  it('A3 mit Freifeld braucht 5×5 nur 24 Aufgaben, ohne 25', () => {
    expect(tasksNeeded(5, true)).toBe(24);
    expect(tasksNeeded(5, false)).toBe(25);
    expect(tasksNeeded(3, true)).toBe(8);
  });

  it('G1 von 5×5 mit Freifeld auf 4×4: das Freifeld geht aus', () => {
    expect(withSize({ ...settings, freeCell: true }, 4)).toEqual({ ...settings, size: 4, freeCell: false });
  });

  it('von 5×5 mit Freifeld auf 7×7: das Freifeld bleibt an', () => {
    expect(withSize({ ...settings, freeCell: true }, 7)).toEqual({ ...settings, size: 7, freeCell: true });
  });
});

describe('Enddatum und Zustand', () => {
  it('heute zählt nach deutscher Zeit, auch kurz nach Mitternacht', () => {
    // 00:30 Uhr deutscher Zeit am 6. Dezember ist in UTC noch der 5.
    expect(berlinToday(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06');
    // Sommerzeit: 00:30 Uhr am 1. Juli ist 22:30 UTC am 30. Juni.
    expect(berlinToday(new Date('2027-06-30T22:30:00Z'))).toBe('2027-07-01');
  });

  it('V5 das Enddatum muss nach heute liegen', () => {
    expect(isEndDateValid('2026-12-04', NOW)).toBe(false);
    expect(isEndDateValid('2026-12-05', NOW)).toBe(false);
    expect(isEndDateValid('2026-12-06', NOW)).toBe(true);
    expect(isEndDateValid('2027-03-12', NOW)).toBe(true);
  });

  it('ein nicht gestartetes Spiel ist in Vorbereitung', () => {
    expect(gameStatus(game(), NOW)).toBe('preparation');
    expect(statusLabel(game({ endsOn: '2027-03-12' }), NOW)).toBe('In Vorbereitung');
  });

  it('ein gestartetes Spiel läuft, mit oder ohne Enddatum', () => {
    const started = { startedAt: '2026-12-05T09:00:00Z' };
    expect(statusLabel(game({ ...started, endsOn: '2027-03-12' }), NOW)).toBe('Läuft bis 12.03.');
    expect(statusLabel(game(started), NOW)).toBe('Läuft');
  });

  it('G2 das Enddatum gilt bis 23:59 Uhr deutscher Zeit am 12.03.', () => {
    const running = game({ startedAt: '2027-03-05T09:00:00Z', endsOn: '2027-03-12' });
    // 23:59 Uhr deutscher Zeit (Winterzeit, UTC+1).
    expect(gameStatus(running, new Date('2027-03-12T22:59:59Z'))).toBe('running');
    // 00:00 Uhr am 13.03.
    expect(gameStatus(running, new Date('2027-03-12T23:00:00Z'))).toBe('ended');
    expect(statusLabel(running, new Date('2027-03-12T23:00:00Z'))).toBe('Beendet');
  });
});

describe('Meine Spiele', () => {
  it('A2 Zeile beim eigenen Spiel: Zustand, Größe, „Du leitest“', () => {
    expect(summaryLine(game(), TOM, NOW)).toBe('In Vorbereitung · 5×5 · Du leitest');
  });

  it('Zeile bei einem fremden Spiel ohne „Du leitest“', () => {
    expect(summaryLine(game({ size: 3 }), ANNA, NOW)).toBe('In Vorbereitung · 3×3');
  });

  it('A8 laufende oben, dann in Vorbereitung, dann beendete, darin die neuesten zuerst', () => {
    const started = '2026-12-01T09:00:00Z';
    const games = [
      game({ id: 'vorbereitung-alt', createdAt: '2026-11-01T10:00:00Z' }),
      game({ id: 'beendet', startedAt: started, endsOn: '2026-12-02' }),
      game({ id: 'läuft-alt', startedAt: started, createdAt: '2026-11-02T10:00:00Z' }),
      game({ id: 'vorbereitung-neu', createdAt: '2026-12-04T10:00:00Z' }),
      game({ id: 'läuft-neu', startedAt: started, createdAt: '2026-11-03T10:00:00Z', endsOn: '2027-01-01' }),
    ];
    expect(sortGames(games, NOW).map((g) => g.id)).toEqual([
      'läuft-neu',
      'läuft-alt',
      'vorbereitung-neu',
      'vorbereitung-alt',
      'beendet',
    ]);
  });
});

describe('Was sich ändern lässt', () => {
  it('vor dem Start ändert der Ersteller alles und kann löschen', () => {
    expect(editableParts(game(), TOM, NOW)).toEqual({ settings: true, titleAndEndDate: true, delete: true });
  });

  it('nach dem Start nur noch Titel und Enddatum, kein Löschen', () => {
    const running = game({ startedAt: '2026-12-05T09:00:00Z' });
    expect(editableParts(running, TOM, NOW)).toEqual({ settings: false, titleAndEndDate: true, delete: false });
  });

  it('nach dem Ende nichts mehr', () => {
    const ended = game({ startedAt: '2026-12-01T09:00:00Z', endsOn: '2026-12-02' });
    expect(editableParts(ended, TOM, NOW)).toEqual({ settings: false, titleAndEndDate: false, delete: false });
  });

  it('V1 Mitspieler ändern nichts', () => {
    expect(editableParts(game(), ANNA, NOW)).toEqual({ settings: false, titleAndEndDate: false, delete: false });
  });
});

// Nachtrag vom 05.12.2026: mehrere Nachweise als Häkchen (Szenarien N1–N3, N7).
describe('Voreinstellung für den Nachweis', () => {
  it('N1 ein neues Spiel hat nur „Keiner“ angehakt', () => {
    expect(NEW_GAME.defaultProofTypes).toEqual(['none']);
  });

  it('N2 „Foto“ anhaken nimmt „Keiner“ weg, „Bestätigung“ kommt dazu', () => {
    expect(toggleProofType(['none'], 'photo', true)).toEqual(['photo']);
    expect(toggleProofType(['photo'], 'confirmation', true)).toEqual(['photo', 'confirmation']);
  });

  it('N3 „Keiner“ anhaken nimmt alle anderen weg', () => {
    expect(toggleProofType(['photo', 'confirmation'], 'none', true)).toEqual(['none']);
  });

  it('N7 wird das letzte Häkchen weggenommen, ist wieder „Keiner“ angehakt', () => {
    expect(toggleProofType(['photo'], 'photo', false)).toEqual(['none']);
    expect(toggleProofType(['none'], 'none', false)).toEqual(['none']);
  });

  it('ein Häkchen wegnehmen lässt die übrigen stehen', () => {
    expect(toggleProofType(['photo', 'video', 'confirmation'], 'video', false)).toEqual(['photo', 'confirmation']);
  });

  it('Reihenfolge immer Foto, Video, Bestätigung, ohne doppelte', () => {
    expect(toggleProofType(['confirmation'], 'photo', true)).toEqual(['photo', 'confirmation']);
    expect(toggleProofType(['photo'], 'photo', true)).toEqual(['photo']);
  });
});
