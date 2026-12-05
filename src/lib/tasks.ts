import { MESSAGES, type ActionResult } from './auth';
import type { Cell, Task } from './boardRules';
import type { ProofType } from './gameRules';
import { run } from './games';
import { supabase } from './supabase';

// Zugang der App zu den Aufgaben (Issue #33). Wer sie sehen und ändern darf und was nach dem Start gesperrt ist,
// entscheidet die Datenbank selbst (supabase/migrations/20261205150000_tasks.sql); die App fragt nur ab.

type TaskRow = {
  id: string;
  row_index: number | null;
  column_index: number | null;
  text: string;
  keyword: string | null;
  proof_types: ProofType[];
};

const COLUMNS = 'id, row_index, column_index, text, keyword, proof_types';

function fromRow(row: TaskRow): Task {
  return {
    id: row.id,
    row: row.row_index,
    column: row.column_index,
    text: row.text,
    keyword: row.keyword,
    proofTypes: row.proof_types,
  };
}

/** Was im Fenster eines Felds gespeichert wird. */
export type TaskInput = { text: string; keyword: string | null; proofTypes: ProofType[] };

/** Alle Aufgaben eines Spiels, die die angemeldete Person sehen darf; vor dem Start bei ausgeschaltetem Schalter keine. */
export async function loadTasks(gameId: string): Promise<{ tasks: Task[]; error: ActionResult }> {
  const { data, error } = await run(() => supabase.from('tasks').select(COLUMNS).eq('game_id', gameId));
  return { tasks: ((data ?? []) as TaskRow[]).map(fromRow), error };
}

/**
 * Speichert die Aufgabe eines Felds. Ein leeres Feld bekommt eine neue Aufgabe; deren Kennung erzeugt die App
 * vorher, damit eine nach einem Funkloch wiederholte Eingabe keine zweite ergibt (wie beim Anlegen eines Spiels):
 * Ging die Antwort verloren, obwohl die Aufgabe ankam, scheitert die Wiederholung, und die App ändert die vorhandene.
 */
export async function saveTask(
  gameId: string,
  cell: Cell,
  id: string,
  isNew: boolean,
  input: TaskInput,
): Promise<{ task: Task | null; error: ActionResult }> {
  const fields = { text: input.text, keyword: input.keyword, proof_types: input.proofTypes };
  if (isNew) {
    const row = { id, game_id: gameId, row_index: cell.row, column_index: cell.column, ...fields };
    const created = await run(() => supabase.from('tasks').insert(row).select(COLUMNS).single());
    if (created.data) return { task: fromRow(created.data as TaskRow), error: null };
    const existing = await run(() => supabase.from('tasks').select('id').eq('id', id).maybeSingle());
    if (!existing.data) return { task: null, error: created.error };
  }
  const { data, error } = await run(() => supabase.from('tasks').update(fields).eq('id', id).select(COLUMNS).single());
  return { task: data ? fromRow(data as TaskRow) : null, error };
}

/**
 * Speichert nach dem Start nur Text und Stichwort (BRT-05): Den Nachweis mitzuschicken, lehnte die Datenbank dann
 * auch ab, wenn er gleich bliebe.
 */
export async function correctTask(id: string, input: Omit<TaskInput, 'proofTypes'>): Promise<{ task: Task | null; error: ActionResult }> {
  const { data, error } = await run(() =>
    supabase.from('tasks').update({ text: input.text, keyword: input.keyword }).eq('id', id).select(COLUMNS).single(),
  );
  return { task: data ? fromRow(data as TaskRow) : null, error };
}

/** „Feld leeren“: löscht die Aufgabe; die Datenbank erlaubt das nur dem Ersteller und nur vor dem Start. */
export async function deleteTask(id: string): Promise<ActionResult> {
  const { data, error } = await run(() => supabase.from('tasks').delete().eq('id', id).select('id'));
  if (error) return error;
  // Nichts gelöscht heißt: Die Datenbank hat es nicht erlaubt, etwa weil das Spiel inzwischen gestartet ist.
  return data && data.length > 0 ? null : MESSAGES.failed;
}

/** „Tauschen“: zwei Felder wechseln in einem Schritt den Platz, samt Stichwort und Nachweis (B4). */
export async function swapCells(gameId: string, from: Cell, to: Cell): Promise<ActionResult> {
  const args = { game: gameId, from_row: from.row, from_column: from.column, to_row: to.row, to_column: to.column };
  return (await run(() => supabase.rpc('swap_cells', args))).error;
}

/** Holt eine Aufgabe aus „Nicht mehr auf dem Brett“ zurück auf ein leeres Feld (B5). */
export async function placeTask(id: string, cell: Cell): Promise<ActionResult> {
  return (await run(() => supabase.from('tasks').update({ row_index: cell.row, column_index: cell.column }).eq('id', id))).error;
}

/** Anzeigename des Erstellers für „Tom bereitet das Brett noch vor.“; `null`, wenn er nicht gelesen werden kann. */
export async function loadCreatorName(creatorId: string): Promise<{ name: string | null; error: ActionResult }> {
  const { data, error } = await run(() =>
    supabase.from('profiles').select('display_name').eq('id', creatorId).maybeSingle(),
  );
  return { name: (data as { display_name: string } | null)?.display_name ?? null, error };
}
