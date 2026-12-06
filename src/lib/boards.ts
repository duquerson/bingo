import { MESSAGES, type ActionResult } from './auth';
import { run } from './games';
import { PLAY_MESSAGES, type BoardCell } from './playRules';
import { supabase } from './supabase';

// Zugang der App zu den Brettern (Issue #6). Wer startet, wer wo abhakt und wer welche Bretter sieht, entscheidet die
// Datenbank selbst (supabase/migrations/20261206130000_boards.sql); die App fragt nur und zeigt die Meldungen.

type Row = { task_id: string; row_index: number; column_index: number; checked_at: string | null };

/** Das Brett einer Person in einem Spiel; leer, wenn das Spiel noch nicht läuft oder man es nicht sehen darf. */
export async function loadBoard(gameId: string, userId: string): Promise<{ cells: BoardCell[]; error: ActionResult }> {
  const { data, error } = await run(() =>
    supabase
      .from('board_cells')
      .select('task_id, row_index, column_index, checked_at')
      .eq('game_id', gameId)
      .eq('user_id', userId),
  );
  const cells = ((data ?? []) as Row[]).map((row) => ({
    taskId: row.task_id,
    row: row.row_index,
    column: row.column_index,
    checkedAt: row.checked_at,
  }));
  return { cells, error };
}

/** Feste Ablehnungen der Datenbank und ihr Satz in der App; alles andere ist „hat nicht geklappt“. */
const REFUSALS: Record<string, string> = {
  ends_on_passed: PLAY_MESSAGES.endDatePassed,
  // Etwa nach Mitternacht auf einer noch offenen Seite.
  game_ended: PLAY_MESSAGES.gameOver,
};

/** Führt eine Funktion der Datenbank aus und macht aus einer bekannten Ablehnung ihren Satz. */
async function call<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: ActionResult }> {
  let refusal: string | null = null;
  const result = await run(async () => {
    const response = await supabase.rpc(name, args);
    const message = (response.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message in REFUSALS) {
      refusal = REFUSALS[message] ?? null;
      return { data: null, error: null };
    }
    return response;
  });
  return refusal ? { data: null, error: refusal } : { data: result.data as T | null, error: result.error };
}

/** „Spiel starten“: Die Datenbank prüft Ersteller, leere Felder und Enddatum selbst. */
export async function startGame(gameId: string): Promise<ActionResult> {
  return (await call('start_game', { game: gameId })).error;
}

/** „Erledigt“: hakt die Aufgabe auf dem eigenen Brett ab und liefert den gespeicherten Zeitpunkt. */
export async function checkCell(taskId: string): Promise<{ checkedAt: string | null; error: ActionResult }> {
  const { data, error } = await call<string>('check_cell', { task: taskId });
  if (error) return { checkedAt: null, error };
  return data ? { checkedAt: data, error: null } : { checkedAt: null, error: MESSAGES.failed };
}

/** „Doch nicht erledigt“: nimmt den Haken auf dem eigenen Brett zurück. */
export async function uncheckCell(taskId: string): Promise<ActionResult> {
  return (await call('uncheck_cell', { task: taskId })).error;
}
