import { PROOF_TYPE_LABELS, type ProofType } from './gameRules';

// Regeln für das Füllen des Bretts, die ohne Datenbank gelten (Issue #33). Was die Datenbank zusätzlich selbst prüft,
// steht in supabase/migrations/20261205150000_tasks.sql.

/** Ein Feld des Bretts, von oben links gezählt ab 0. */
export type Cell = { row: number; column: number };

/** Eine Aufgabe; ohne Feld (`row` und `column` leer) steht sie unter „Nicht mehr auf dem Brett“. */
export type Task = {
  id: string;
  row: number | null;
  column: number | null;
  text: string;
  /** Nur bei 6×6 und 7×7 nötig (SPL-06). */
  keyword: string | null;
  /** „Keiner“ allein oder eins bis drei aus Foto, Video, Bestätigung; einer davon genügt (BRT-04). */
  proofTypes: ProofType[];
};

/** Wortlaut aus dem Issue #33, „Beispiel“. */
export const TASK_MESSAGES = {
  textTooLong: 'Die Aufgabe darf höchstens 120 Zeichen haben.',
  keywordTooLong: 'Das Stichwort darf höchstens 12 Zeichen haben.',
  pickSwapTarget: 'Tippe das Feld an, mit dem getauscht werden soll.',
} as const;

const TEXT_MAX = 120;
const KEYWORD_MAX = 12;

/** Zeichen, wie man sie sieht: Ein Emoji zählt als eines (wie beim Titel und beim Anzeigenamen). */
function graphemes(text: string): string[] {
  return [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(text)].map((part) => part.segment);
}

/** Ob das Brett Stichwörter braucht: bei 6×6 und 7×7 (SPL-06). */
export function needsKeyword(size: number): boolean {
  return size >= 6;
}

/**
 * Vorschlag für das Stichwort: das erste Wort der Aufgabe ohne Satzzeichen am Ende. Ein langes Wort wird auf 12 Zeichen
 * gekürzt, damit der Vorschlag ohne Meldung gespeichert werden kann.
 */
export function suggestKeyword(text: string): string {
  const first = text.trim().split(/\s+/)[0] ?? '';
  return graphemes(first.replace(/[.,;:!?…]+$/u, '')).slice(0, KEYWORD_MAX).join('');
}

/** Ergebnis der Prüfung einer Aufgabe; bei Erfolg ohne Leerzeichen am Rand. */
export type TaskCheck =
  | { ok: true; text: string; keyword: string | null }
  | { ok: false; field: 'text' | 'keyword'; message: string };

/**
 * Prüft Aufgabe und Stichwort vor dem Speichern (V9). Eine leere Aufgabe kommt hier nicht an: Dann sind die Knöpfe zum
 * Speichern gesperrt. Bis 5×5 gibt es kein Stichwort; ein leeres Stichwort heißt „noch keins“.
 */
export function checkTask(text: string, keyword: string | null, size: number): TaskCheck {
  const trimmed = text.trim();
  if (graphemes(trimmed).length > TEXT_MAX) return { ok: false, field: 'text', message: TASK_MESSAGES.textTooLong };
  const word = needsKeyword(size) ? (keyword ?? '').trim() : '';
  if (graphemes(word).length > KEYWORD_MAX) return { ok: false, field: 'keyword', message: TASK_MESSAGES.keywordTooLong };
  return { ok: true, text: trimmed, keyword: word === '' ? null : word };
}

/** Ob dieses Feld das Freifeld ist: die Mitte, wenn es zugeschaltet ist (BRT-02). */
export function isFreeCell(cell: Cell, size: number, freeCell: boolean): boolean {
  const middle = Math.floor(size / 2);
  return freeCell && cell.row === middle && cell.column === middle;
}

/** Nummer eines Felds, wie Spielende sie lesen: von oben links zeilenweise ab 1. */
export function cellNumber(cell: Cell, size: number): number {
  return cell.row * size + cell.column + 1;
}

/** Alle Felder, die eine Aufgabe brauchen, in Lesereihenfolge; ohne das Freifeld. */
function taskCells(size: number, freeCell: boolean): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (!isFreeCell({ row, column }, size, freeCell)) cells.push({ row, column });
    }
  }
  return cells;
}

/** Das nächste Feld nach diesem, ohne das Freifeld; `null` nach dem letzten („Speichern und weiter“, B1). */
export function nextCell(cell: Cell, size: number, freeCell: boolean): Cell | null {
  const number = cellNumber(cell, size);
  return taskCells(size, freeCell).find((next) => cellNumber(next, size) > number) ?? null;
}

/** Die Aufgabe auf einem Feld, falls es eine hat. */
export function taskAt(tasks: Task[], cell: Cell): Task | undefined {
  return tasks.find((task) => task.row === cell.row && task.column === cell.column);
}

/** Ob eine Aufgabe auf dem Brett dieser Größe Platz hat. */
function isOnBoard(task: Task, size: number, freeCell: boolean): boolean {
  if (task.row === null || task.column === null) return false;
  return task.row < size && task.column < size && !isFreeCell({ row: task.row, column: task.column }, size, freeCell);
}

/**
 * Aufgaben, die auf dem Brett keinen Platz haben („Nicht mehr auf dem Brett“, B5, G5), nach Text sortiert. Die App
 * rechnet das selbst aus, damit die Liste schon beim Umstellen der Größe stimmt; die Datenbank zieht beim Speichern nach.
 */
export function offBoardTasks(tasks: Task[], size: number, freeCell: boolean): Task[] {
  return tasks
    .filter((task) => !isOnBoard(task, size, freeCell))
    .sort((a, b) => a.text.localeCompare(b.text, 'de', { numeric: true }));
}

/** Das erste leere Feld, in das eine Aufgabe zurückgeholt werden kann; nie das Freifeld. */
export function firstEmptyCell(tasks: Task[], size: number, freeCell: boolean): Cell | null {
  return taskCells(size, freeCell).find((cell) => !taskAt(tasks, cell)) ?? null;
}

/**
 * Wie viele Felder noch fehlen; bei 6×6 und 7×7 zählt ein Feld ohne Stichwort mit (G8). Diese Zahl muss 0 sein, damit
 * das Spiel starten darf (#6).
 */
export function missingCount(tasks: Task[], size: number, freeCell: boolean): number {
  return taskCells(size, freeCell).filter((cell) => {
    const task = taskAt(tasks, cell);
    return !task || (needsKeyword(size) && !task.keyword);
  }).length;
}

/** „Noch 3 Felder ohne Aufgabe“ (B6); `null`, wenn nichts fehlt. */
export function missingLabel(count: number): string | null {
  if (count === 0) return null;
  return count === 1 ? 'Noch 1 Feld ohne Aufgabe' : `Noch ${count} Felder ohne Aufgabe`;
}

/**
 * „Steht schon auf Feld 7.“, wenn dieselbe Aufgabe schon auf einem anderen Feld steht (B7); Groß- und Kleinschreibung
 * und Leerzeichen am Rand sind egal. Nur ein Hinweis, gespeichert wird trotzdem.
 */
export function duplicateHint(text: string, tasks: Task[], size: number, freeCell: boolean, ownId: string | null): string | null {
  const normalize = (value: string) => value.trim().toLocaleLowerCase('de');
  const wanted = normalize(text);
  if (wanted === '') return null;
  const other = tasks.find(
    (task) => task.id !== ownId && isOnBoard(task, size, freeCell) && normalize(task.text) === wanted,
  );
  return other ? `Steht schon auf Feld ${cellNumber({ row: other.row!, column: other.column! }, size)}.` : null;
}

const PROOF_ORDER: ProofType[] = ['photo', 'video', 'confirmation'];

/**
 * Nachweis zum Lesen, z. B. „Nachweis: Foto oder Bestätigung“ (M6); immer in der Reihenfolge Foto, Video, Bestätigung.
 * Steht im Fenster für Mitspieler und als Vorlese-Beschriftung der Zeichen.
 */
export function proofLabel(types: ProofType[]): string {
  const names = PROOF_ORDER.filter((type) => types.includes(type)).map((type) => PROOF_TYPE_LABELS[type]);
  if (names.length === 0) return 'Nachweis: keiner';
  const last = names.pop()!;
  return `Nachweis: ${names.length > 0 ? `${names.join(', ')} oder ${last}` : last}`;
}
