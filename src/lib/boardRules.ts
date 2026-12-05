import type { ProofType } from './gameRules';

// Regeln für das Füllen des Bretts, die ohne Datenbank gelten (Issue #33). Was die Datenbank zusätzlich selbst prüft,
// steht in supabase/migrations/20261205150000_tasks.sql. Gerüst: Die Umsetzung folgt nach den Tests.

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

/** Ob das Brett Stichwörter braucht: bei 6×6 und 7×7 (SPL-06). */
export const needsKeyword: (size: number) => boolean = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Vorschlag für das Stichwort: das erste Wort der Aufgabe, höchstens 12 Zeichen. */
export const suggestKeyword: (text: string) => string = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Ergebnis der Prüfung einer Aufgabe; bei Erfolg ohne Leerzeichen am Rand. */
export type TaskCheck =
  | { ok: true; text: string; keyword: string | null }
  | { ok: false; field: 'text' | 'keyword'; message: string };

/** Prüft Aufgabe und Stichwort vor dem Speichern. */
export const checkTask: (text: string, keyword: string | null, size: number) => TaskCheck = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Ob dieses Feld das Freifeld ist. */
export const isFreeCell: (cell: Cell, size: number, freeCell: boolean) => boolean = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Nummer eines Felds, wie Spielende sie lesen: von oben links zeilenweise ab 1. */
export const cellNumber: (cell: Cell, size: number) => number = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Das nächste Feld nach diesem, ohne das Freifeld; `null` nach dem letzten. */
export const nextCell: (cell: Cell, size: number, freeCell: boolean) => Cell | null = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Die Aufgabe auf einem Feld, falls es eine hat. */
export const taskAt: (tasks: Task[], cell: Cell) => Task | undefined = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Aufgaben, die auf dem Brett keinen Platz haben („Nicht mehr auf dem Brett“). */
export const offBoardTasks: (tasks: Task[], size: number, freeCell: boolean) => Task[] = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Das erste leere Feld, in das eine Aufgabe zurückgeholt werden kann. */
export const firstEmptyCell: (tasks: Task[], size: number, freeCell: boolean) => Cell | null = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Wie viele Felder noch fehlen; bei 6×6 und 7×7 zählt ein Feld ohne Stichwort mit. */
export const missingCount: (tasks: Task[], size: number, freeCell: boolean) => number = () => {
  throw new Error('noch nicht umgesetzt');
};

/** „Noch 3 Felder ohne Aufgabe“; `null`, wenn nichts fehlt. */
export const missingLabel: (count: number) => string | null = () => {
  throw new Error('noch nicht umgesetzt');
};

/** „Steht schon auf Feld 7.“, wenn dieselbe Aufgabe schon auf einem anderen Feld steht. */
export const duplicateHint: (text: string, tasks: Task[], size: number, freeCell: boolean, ownId: string | null) => string | null = () => {
  throw new Error('noch nicht umgesetzt');
};

/** Nachweis zum Lesen, z. B. „Nachweis: Foto oder Bestätigung“; immer in der Reihenfolge Foto, Video, Bestätigung. */
export const proofLabel: (types: ProofType[]) => string = () => {
  throw new Error('noch nicht umgesetzt');
};
