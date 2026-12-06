// Regeln fürs Spielen ohne Datenbank (Issue #6, Wortlaut, Szenarien G8, G9, G11, V17 und Akzeptanzkriterien). Die
// Aufgaben sind erfunden.
import { describe, expect, it } from 'vitest';
import type { Task } from '../../src/lib/boardRules';
import {
  PLAY_MESSAGES,
  canCheckHere,
  doneLabel,
  endDatePassed,
  parkedNotice,
  placeOnBoard,
  startQuestion,
  uncheckQuestion,
  type BoardCell,
} from '../../src/lib/playRules';

const task = (id: string, row: number | null, column: number | null, text = id): Task => ({
  id,
  row,
  column,
  text,
  keyword: null,
  proofTypes: ['none'],
});

const cellOf = (taskId: string, row: number, column: number, checkedAt: string | null = null): BoardCell => ({
  taskId,
  row,
  column,
  checkedAt,
});

describe('Wortlaut', () => {
  it('Rückfrage beim Start mit dem Titel', () => {
    expect(startQuestion('Skiurlaub 2027')).toBe(
      '‚Skiurlaub 2027‘ starten? Danach lassen sich nur noch die Texte der Aufgaben korrigieren.',
    );
  });

  it('G11 Hinweis auf Aufgaben unter „Nicht mehr auf dem Brett“, Einzahl und Mehrzahl, sonst keiner', () => {
    expect(parkedNotice(2)).toBe('2 Aufgaben unter ‚Nicht mehr auf dem Brett‘ kommen nicht ins Spiel.');
    expect(parkedNotice(1)).toBe('1 Aufgabe unter ‚Nicht mehr auf dem Brett‘ kommt nicht ins Spiel.');
    expect(parkedNotice(0)).toBeNull();
  });

  it('Rückfrage beim Zurücknehmen mit der Aufgabe', () => {
    expect(uncheckQuestion('Glühwein getrunken')).toBe('Haken bei ‚Glühwein getrunken‘ zurücknehmen?');
  });

  it('feste Meldungen aus dem Issue', () => {
    expect(PLAY_MESSAGES).toEqual({
      endDatePassed: 'Das Enddatum ist schon vorbei. Wähle ein neues.',
      gameOver: 'Das Spiel ist vorbei.',
      freeCell: 'Freifeld – von Anfang an erledigt.',
    });
  });
});

describe('Zähler über dem Brett', () => {
  it('zählt erledigte Felder von allen Feldern des Bretts', () => {
    const cells = [cellOf('a', 0, 0, '2027-03-05T10:00:00Z'), cellOf('b', 0, 1), cellOf('c', 0, 2, '2027-03-05T11:00:00Z')];
    expect(doneLabel(cells, 5, false)).toBe('2 von 25 erledigt');
  });

  it('G9 das Freifeld ist von Anfang an erledigt und zählt mit', () => {
    expect(doneLabel([], 5, true)).toBe('1 von 25 erledigt');
    expect(doneLabel([cellOf('a', 0, 0, '2027-03-05T10:00:00Z')], 7, true)).toBe('2 von 49 erledigt');
  });
});

describe('abhaken', () => {
  it('nur Felder mit Nachweis „keiner“ lassen sich in #6 abhaken (V17)', () => {
    expect(canCheckHere(['none'])).toBe(true);
    for (const types of [['photo'], ['video'], ['confirmation'], ['photo', 'confirmation']] as const) {
      expect(canCheckHere([...types]), types.join()).toBe(false);
    }
  });
});

describe('Enddatum beim Start (G8)', () => {
  const now = new Date('2027-03-05T22:30:00Z'); // 23:30 Uhr in Deutschland

  it('gestern ist vorbei, heute und ohne Enddatum nicht', () => {
    expect(endDatePassed('2027-03-04', now)).toBe(true);
    expect(endDatePassed('2027-03-05', now)).toBe(false);
    expect(endDatePassed(null, now)).toBe(false);
  });
});

describe('eigene Anordnung', () => {
  it('legt die Aufgaben auf die Felder des eigenen Bretts; Text und Nachweis bleiben die der Aufgabe', () => {
    const tasks = [task('a', 0, 0, 'Lift'), task('b', 0, 1, 'Glühwein'), task('übrig', null, null)];
    const placed = placeOnBoard(tasks, [cellOf('a', 2, 3), cellOf('b', 0, 0)]);
    expect(placed).toEqual([
      { ...tasks[0], row: 2, column: 3 },
      { ...tasks[1], row: 0, column: 0 },
    ]);
  });

  it('eine Aufgabe, die die App (noch) nicht kennt, fehlt einfach', () => {
    expect(placeOnBoard([], [cellOf('a', 0, 0)])).toEqual([]);
  });
});
