import { MESSAGES, messageFor, type ActionResult } from './auth';
import { GAME_MESSAGES, type Game, type GameSettings, type ProofType } from './gameRules';
import { supabase } from './supabase';

// Zugang der App zu den Spielen (Issue #32). Welche Spiele jemand sieht und ändern darf, entscheidet die Datenbank
// selbst (supabase/migrations/20261205120000_games.sql); die App fragt nur ab und zeigt Meldungen.

type GameRow = {
  id: string;
  creator_id: string;
  title: string;
  size: number;
  free_cell: boolean;
  shuffle_per_player: boolean;
  tasks_visible_before_start: boolean;
  default_proof_types: ProofType[];
  ends_on: string | null;
  started_at: string | null;
  created_at: string;
};

const COLUMNS =
  'id, creator_id, title, size, free_cell, shuffle_per_player, tasks_visible_before_start, default_proof_types, ends_on, started_at, created_at';

function fromRow(row: GameRow): Game {
  return {
    id: row.id,
    creatorId: row.creator_id,
    title: row.title,
    size: row.size,
    freeCell: row.free_cell,
    shufflePerPlayer: row.shuffle_per_player,
    tasksVisibleBeforeStart: row.tasks_visible_before_start,
    defaultProofTypes: row.default_proof_types,
    endsOn: row.ends_on,
    startedAt: row.started_at,
    createdAt: row.created_at,
  };
}

function toRow(settings: Partial<GameSettings>): Partial<GameRow> {
  const row: Partial<GameRow> = {};
  if (settings.title !== undefined) row.title = settings.title;
  if (settings.size !== undefined) row.size = settings.size;
  if (settings.freeCell !== undefined) row.free_cell = settings.freeCell;
  if (settings.shufflePerPlayer !== undefined) row.shuffle_per_player = settings.shufflePerPlayer;
  if (settings.tasksVisibleBeforeStart !== undefined) row.tasks_visible_before_start = settings.tasksVisibleBeforeStart;
  if (settings.defaultProofTypes !== undefined) row.default_proof_types = settings.defaultProofTypes;
  if (settings.endsOn !== undefined) row.ends_on = settings.endsOn;
  return row;
}

/** Meldung zu einem Fehler der Datenbank; ein abgelehntes Enddatum (z. B. kurz nach Mitternacht) bekommt seinen Satz. */
function gameMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && (error as { message?: unknown }).message === 'ends_on_not_in_future') {
    return GAME_MESSAGES.endDateNotFuture;
  }
  return messageFor(error, MESSAGES.failed);
}

/**
 * Führt eine Abfrage aus und macht aus jedem Fehler, auch einem geworfenen, eine Meldung. Meldet das Gerät selbst
 * „kein Netz“, gibt es die Meldung sofort: Supabase wiederholt Leseabfragen sonst rund 7 Sekunden lang. Bei
 * wackligem Netz, das das Gerät noch als verbunden meldet, helfen diese Wiederholungen dagegen.
 */
export async function run<T>(query: () => PromiseLike<{ data: T; error: unknown }>): Promise<{ data: T | null; error: ActionResult }> {
  if (!navigator.onLine) return { data: null, error: MESSAGES.offline };
  try {
    const { data, error } = await query();
    return error ? { data: null, error: gameMessage(error) } : { data, error: null };
  } catch (error) {
    return { data: null, error: gameMessage(error) };
  }
}

/** Alle Spiele, in denen die angemeldete Person mitspielt (Szenario A1, A8); sortiert wird in der App. */
export async function listGames(): Promise<{ games: Game[]; error: ActionResult }> {
  const { data, error } = await run(() => supabase.from('games').select(COLUMNS));
  return { games: ((data ?? []) as GameRow[]).map(fromRow), error };
}

/** Ein Spiel; `null`, wenn es fehlt oder die angemeldete Person es nicht sehen darf. */
export async function loadGame(id: string): Promise<{ game: Game | null; error: ActionResult }> {
  const { data, error } = await run(() => supabase.from('games').select(COLUMNS).eq('id', id).maybeSingle());
  return { game: data ? fromRow(data as GameRow) : null, error };
}

/**
 * Legt ein Spiel an. Die Kennung `id` erzeugt die App vorher und behält sie bei Wiederholungen: Kam ein erster
 * Versuch an, obwohl die Antwort im Funkloch verloren ging, scheitert der zweite an der Kennung, und es bleibt bei
 * einem Spiel (Szenario G4). Dann wird das schon angelegte Spiel geladen.
 */
export async function createGame(id: string, settings: GameSettings): Promise<{ game: Game | null; error: ActionResult }> {
  const created = await run(() => supabase.from('games').insert({ id, ...toRow(settings) }).select(COLUMNS).single());
  if (created.data) return { game: fromRow(created.data as GameRow), error: null };
  const existing = await loadGame(id);
  return existing.game ? existing : { game: null, error: created.error };
}

/** Speichert nur die geänderten Einstellungen, damit zwei Geräte sich nicht gegenseitig überschreiben (G4). */
export async function updateGame(id: string, change: Partial<GameSettings>): Promise<{ game: Game | null; error: ActionResult }> {
  const { data, error } = await run(() => supabase.from('games').update(toRow(change)).eq('id', id).select(COLUMNS).single());
  return { game: data ? fromRow(data as GameRow) : null, error };
}

/** Löscht ein Spiel; die Datenbank erlaubt das nur dem Ersteller und nur vor dem Start. */
export async function deleteGame(id: string): Promise<ActionResult> {
  const { data, error } = await run(() => supabase.from('games').delete().eq('id', id).select('id'));
  if (error) return error;
  // Nichts gelöscht heißt: Die Datenbank hat es nicht erlaubt, etwa weil das Spiel inzwischen gestartet ist.
  return data && data.length > 0 ? null : MESSAGES.failed;
}
