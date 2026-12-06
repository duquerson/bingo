import type { Task } from './boardRules';
import { berlinToday, type ProofType } from './gameRules';

// Regeln fürs Spielen, die ohne Datenbank gelten (Issue #6). Was die Datenbank zusätzlich selbst prüft (wer startet,
// wer wo abhakt, wann), steht in supabase/migrations/20261206130000_boards.sql.

/** Ein Feld auf dem Brett eines Mitspielers: welche Aufgabe dort liegt und, falls abgehakt, wann. */
export type BoardCell = { taskId: string; row: number; column: number; checkedAt: string | null };

/** Wortlaut aus dem Issue #6, „Beispiel“. */
export const PLAY_MESSAGES = {
  endDatePassed: 'Das Enddatum ist schon vorbei. Wähle ein neues.',
  gameOver: 'Das Spiel ist vorbei.',
  freeCell: 'Freifeld – von Anfang an erledigt.',
} as const;

/** Rückfrage vor dem Start, z. B. „‚Skiurlaub 2027‘ starten? …“. */
export function startQuestion(title: string): string {
  return `‚${title}‘ starten? Danach lassen sich nur noch die Texte der Aufgaben korrigieren.`;
}

/** Zusatz zur Rückfrage, wenn Aufgaben unter „Nicht mehr auf dem Brett“ liegen (G11); `null`, wenn keine. */
export function parkedNotice(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? '1 Aufgabe unter ‚Nicht mehr auf dem Brett‘ kommt nicht ins Spiel.'
    : `${count} Aufgaben unter ‚Nicht mehr auf dem Brett‘ kommen nicht ins Spiel.`;
}

/** Rückfrage vor „Doch nicht erledigt“, z. B. „Haken bei ‚Glühwein getrunken‘ zurücknehmen?“. */
export function uncheckQuestion(text: string): string {
  return `Haken bei ‚${text}‘ zurücknehmen?`;
}

/** „8 von 25 erledigt“ über dem Brett; das Freifeld ist von Anfang an erledigt und zählt mit (G9). */
export function doneLabel(cells: BoardCell[], size: number, freeCell: boolean): string {
  const done = cells.filter((cell) => cell.checkedAt !== null).length + (freeCell ? 1 : 0);
  return `${done} von ${size * size} erledigt`;
}

/** Ob sich ein Feld hier mit „Erledigt“ abhaken lässt: nur ohne Nachweis; Foto, Video, Bestätigung kommen mit #8–#10. */
export function canCheckHere(proofTypes: ProofType[]): boolean {
  return proofTypes.length === 1 && proofTypes[0] === 'none';
}

/** Ob das Enddatum schon vorbei ist (G8); dann startet das Spiel erst mit einem neuen. Heute zählt noch. */
export function endDatePassed(endsOn: string | null, now: Date): boolean {
  return endsOn !== null && endsOn < berlinToday(now);
}

/**
 * Die Aufgaben so, wie sie auf dem Brett eines Mitspielers liegen: Feld aus seinem Brett, Text, Stichwort und Nachweis
 * aus der Aufgabe. So sieht jeder die Korrekturen des Erstellers, und die Haken bleiben (S8).
 */
export function placeOnBoard(tasks: Task[], cells: BoardCell[]): Task[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return cells.flatMap((cell) => {
    const task = byId.get(cell.taskId);
    return task ? [{ ...task, row: cell.row, column: cell.column }] : [];
  });
}
