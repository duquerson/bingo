// Regeln für das Füllen des Bretts ohne Datenbank (Issue #33, Szenarien B3, B5–B7, G5, G8, V9, M6, M9 und
// Akzeptanzkriterien). Die Aufgaben sind erfunden.
import { describe, expect, it } from 'vitest';
import {
  TASK_MESSAGES,
  cellNumber,
  checkTask,
  duplicateHint,
  firstEmptyCell,
  isFreeCell,
  missingCount,
  missingLabel,
  needsKeyword,
  nextCell,
  offBoardTasks,
  proofLabel,
  suggestKeyword,
  taskAt,
  type Task,
} from '../../src/lib/boardRules';
import { toggleProofType } from '../../src/lib/gameRules';

let counter = 0;

/** Eine Aufgabe auf einem Feld (`row`, `column` ab 0) oder ohne Feld (`null`). */
function task(row: number | null, column: number | null, text = `Aufgabe ${++counter}`, keyword: string | null = null): Task {
  return { id: `id-${++counter}`, row, column, text, keyword, proofTypes: ['none'] };
}

/** Ein ganz gefülltes Brett. */
function fullBoard(size: number, { freeCell = false, keyword = 'Wort' as string | null } = {}): Task[] {
  const tasks: Task[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (freeCell && row === Math.floor(size / 2) && column === Math.floor(size / 2)) continue;
      tasks.push(task(row, column, `Aufgabe ${row}-${column}`, keyword));
    }
  }
  return tasks;
}

describe('Stichwort (SPL-06, B3)', () => {
  it('nur bei 6×6 und 7×7', () => {
    expect([3, 4, 5, 6, 7].map(needsKeyword)).toEqual([false, false, false, true, true]);
  });

  it('B3 vorgeschlagen ist das erste Wort der Aufgabe', () => {
    expect(suggestKeyword('Als Erster am Lift')).toBe('Als');
    expect(suggestKeyword('  Glühwein getrunken')).toBe('Glühwein');
  });

  it('Satzzeichen am Ende des ersten Worts gehören nicht zum Vorschlag', () => {
    expect(suggestKeyword('Kopfstand, mit Skiern')).toBe('Kopfstand');
  });

  it('ein langes erstes Wort wird auf 12 Zeichen gekürzt, damit der Vorschlag gespeichert werden kann', () => {
    expect(suggestKeyword('Schneeballschlacht gewonnen')).toBe('Schneeballsc');
  });

  it('ohne Aufgabe kein Vorschlag', () => {
    expect(suggestKeyword('   ')).toBe('');
  });
});

describe('Aufgabe und Stichwort prüfen (V9)', () => {
  it('Leerzeichen am Rand fallen weg', () => {
    expect(checkTask('  Als Erster am Lift ', ' Lift ', 6)).toEqual({ ok: true, text: 'Als Erster am Lift', keyword: 'Lift' });
  });

  it('V9 Aufgabe höchstens 120 Zeichen; ein Emoji zählt als eines', () => {
    expect(checkTask('x'.repeat(120), null, 5)).toMatchObject({ ok: true });
    expect(checkTask('🎿'.repeat(120), null, 5)).toMatchObject({ ok: true });
    expect(checkTask('x'.repeat(121), null, 5)).toEqual({ ok: false, field: 'text', message: TASK_MESSAGES.textTooLong });
  });

  it('V9 Stichwort höchstens 12 Zeichen', () => {
    expect(checkTask('Als Erster am Lift', 'x'.repeat(12), 6)).toMatchObject({ ok: true });
    expect(checkTask('Als Erster am Lift', 'x'.repeat(13), 7)).toEqual({
      ok: false,
      field: 'keyword',
      message: TASK_MESSAGES.keywordTooLong,
    });
  });

  it('ein leeres Stichwort wird als „kein Stichwort“ gespeichert', () => {
    expect(checkTask('Als Erster am Lift', '  ', 6)).toEqual({ ok: true, text: 'Als Erster am Lift', keyword: null });
  });

  it('bis 5×5 gibt es kein Stichwort, auch kein mitgeschicktes', () => {
    expect(checkTask('Als Erster am Lift', 'x'.repeat(20), 5)).toEqual({ ok: true, text: 'Als Erster am Lift', keyword: null });
  });

  it('Wortlaut der Meldungen aus dem Issue', () => {
    expect(TASK_MESSAGES).toEqual({
      textTooLong: 'Die Aufgabe darf höchstens 120 Zeichen haben.',
      keywordTooLong: 'Das Stichwort darf höchstens 12 Zeichen haben.',
      pickSwapTarget: 'Tippe das Feld an, mit dem getauscht werden soll.',
    });
  });
});

describe('Felder des Bretts', () => {
  it('Felder zählen von oben links zeilenweise ab 1', () => {
    expect(cellNumber({ row: 0, column: 0 }, 5)).toBe(1);
    expect(cellNumber({ row: 1, column: 1 }, 5)).toBe(7);
    expect(cellNumber({ row: 6, column: 6 }, 7)).toBe(49);
  });

  it('das Freifeld liegt in der Mitte und nur, wenn es zugeschaltet ist', () => {
    expect(isFreeCell({ row: 2, column: 2 }, 5, true)).toBe(true);
    expect(isFreeCell({ row: 3, column: 3 }, 7, true)).toBe(true);
    expect(isFreeCell({ row: 2, column: 2 }, 5, false)).toBe(false);
    expect(isFreeCell({ row: 2, column: 1 }, 5, true)).toBe(false);
  });

  it('B1 „Speichern und weiter“: das nächste Feld, auch in der nächsten Zeile', () => {
    expect(nextCell({ row: 0, column: 0 }, 5, false)).toEqual({ row: 0, column: 1 });
    expect(nextCell({ row: 0, column: 4 }, 5, false)).toEqual({ row: 1, column: 0 });
  });

  it('„Speichern und weiter“ überspringt das Freifeld und endet nach dem letzten Feld', () => {
    expect(nextCell({ row: 2, column: 1 }, 5, true)).toEqual({ row: 2, column: 3 });
    expect(nextCell({ row: 4, column: 4 }, 5, false)).toBeNull();
  });

  it('die Aufgabe auf einem Feld', () => {
    const lift = task(1, 2, 'Als Erster am Lift');
    expect(taskAt([task(0, 0), lift], { row: 1, column: 2 })).toBe(lift);
    expect(taskAt([lift], { row: 2, column: 1 })).toBeUndefined();
  });
});

describe('„Nicht mehr auf dem Brett“ (B5, G5)', () => {
  it('B5 ein volles 5×5 auf 4×4: 9 Aufgaben haben keinen Platz', () => {
    expect(offBoardTasks(fullBoard(5), 4, false)).toHaveLength(9);
  });

  it('G5 Freifeld zugeschaltet: die Aufgabe aus der Mitte hat keinen Platz', () => {
    const middle = task(2, 2, 'Glühwein getrunken');
    expect(offBoardTasks([task(0, 0), middle], 5, true)).toEqual([middle]);
  });

  it('Aufgaben ohne Feld stehen ebenfalls dort', () => {
    const parked = task(null, null);
    expect(offBoardTasks([task(0, 0), parked], 5, false)).toEqual([parked]);
  });

  it('B5 zurückholen geht ins erste leere Feld, nie ins Freifeld', () => {
    expect(firstEmptyCell([task(0, 0), task(0, 1)], 5, false)).toEqual({ row: 0, column: 2 });
    const allButMiddle = fullBoard(5, { freeCell: true });
    expect(firstEmptyCell(allButMiddle, 5, true)).toBeNull();
    expect(firstEmptyCell([], 3, true)).toEqual({ row: 0, column: 0 });
  });
});

describe('„Noch … Felder ohne Aufgabe“ (B6, G8)', () => {
  it('B6 drei leere Felder', () => {
    const tasks = fullBoard(5).slice(3);
    expect(missingCount(tasks, 5, false)).toBe(3);
    expect(missingLabel(3)).toBe('Noch 3 Felder ohne Aufgabe');
  });

  it('ein leeres Feld in der Einzahl, kein Satz, wenn nichts fehlt', () => {
    expect(missingLabel(1)).toBe('Noch 1 Feld ohne Aufgabe');
    expect(missingLabel(0)).toBeNull();
  });

  it('das Freifeld braucht keine Aufgabe', () => {
    expect(missingCount(fullBoard(5, { freeCell: true }), 5, true)).toBe(0);
  });

  it('Aufgaben ohne Platz auf dem Brett zählen nicht', () => {
    expect(missingCount([...fullBoard(4), task(null, null)], 4, false)).toBe(0);
    expect(missingCount(fullBoard(5), 4, false)).toBe(0);
  });

  it('G8 bei 6×6 zählt ein Feld ohne Stichwort mit', () => {
    const tasks = fullBoard(6);
    tasks[0] = { ...tasks[0]!, keyword: null };
    expect(missingCount(tasks, 6, false)).toBe(1);
  });

  it('bis 5×5 zählt das Stichwort nicht', () => {
    expect(missingCount(fullBoard(5, { keyword: null }), 5, false)).toBe(0);
  });
});

describe('gleiche Aufgabe (B7)', () => {
  const glühwein = task(1, 1, 'Glühwein getrunken');

  it('B7 Hinweis auf das andere Feld; Groß-/Kleinschreibung und Leerzeichen am Rand egal', () => {
    expect(duplicateHint('  glühwein GETRUNKEN ', [glühwein], 5, false, null)).toBe('Steht schon auf Feld 7.');
  });

  it('kein Hinweis für das eigene Feld oder eine andere Aufgabe', () => {
    expect(duplicateHint('Glühwein getrunken', [glühwein], 5, false, glühwein.id)).toBeNull();
    expect(duplicateHint('Glühwein bestellt', [glühwein], 5, false, null)).toBeNull();
    expect(duplicateHint('', [glühwein], 5, false, null)).toBeNull();
  });

  it('eine Aufgabe ohne Platz auf dem Brett hat kein Feld und gibt keinen Hinweis', () => {
    expect(duplicateHint('Glühwein getrunken', [task(null, null, 'Glühwein getrunken')], 5, false, null)).toBeNull();
  });
});

describe('Nachweis zum Lesen (M6)', () => {
  it('Wortlaut aus dem Issue, immer in der Reihenfolge Foto, Video, Bestätigung', () => {
    expect(proofLabel(['none'])).toBe('Nachweis: keiner');
    expect(proofLabel(['photo'])).toBe('Nachweis: Foto');
    expect(proofLabel(['confirmation', 'photo'])).toBe('Nachweis: Foto oder Bestätigung');
    expect(proofLabel(['confirmation', 'video', 'photo'])).toBe('Nachweis: Foto, Video oder Bestätigung');
  });

  it('M9 dieselben Regeln für die Häkchen wie bei der Voreinstellung: das letzte weg, dann „Keiner“', () => {
    expect(toggleProofType(['photo'], 'photo', false)).toEqual(['none']);
  });
});
