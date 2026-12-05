import type { ActionResult } from './auth';
import { run } from './games';
import { INVITE_MESSAGES } from './inviteRules';
import { supabase } from './supabase';

// Zugang der App zur Mitspielerliste (Issue #37, EIN-02). Wer was sehen und ändern darf, entscheidet die Datenbank
// selbst (supabase/migrations/20261205190000_manage_players.sql); die App fragt nur und zeigt die Meldungen.

/** Eine Person in der Liste „Mitspieler“ oder, nur beim Ersteller, „Entfernt“; Mail-Adressen gibt es hier nicht. */
export type ListedPlayer = { userId: string; name: string; removed: boolean };

/** Wortlaut aus dem Issue #37, „Beispiel“. */
export const PLAYER_MESSAGES = {
  confirmLeave: 'Wirklich austreten? Dein Stand und deine Beweise werden gelöscht.',
  confirmRenew: 'Neuen Link und Code erstellen? Die alten gehen dann nicht mehr. Wer schon dabei ist, bleibt dabei.',
} as const;

/** Rückfrage vor dem Entfernen, z. B. „Ben entfernen? Sein Stand und seine Beweise werden gelöscht.“ */
export function confirmRemoveText(name: string): string {
  return `${name} entfernen? Sein Stand und seine Beweise werden gelöscht.`;
}

type Row = { user_id: string; display_name: string | null; removed: boolean };

/** Mitspieler eines Spiels in der Reihenfolge des Beitretens, beim Ersteller danach die Entfernten. */
export async function loadPlayers(gameId: string): Promise<{ players: ListedPlayer[]; error: ActionResult }> {
  const { data, error } = await run(() => supabase.rpc('list_players', { game: gameId }));
  const rows = (data ?? []) as Row[];
  // Ohne Anzeigenamen kommt niemand über die App ins Spiel; der Strich hält nur die Liste lesbar.
  return { players: rows.map((row) => ({ userId: row.user_id, name: row.display_name ?? '–', removed: row.removed })), error };
}

/**
 * Führt eine Änderung aus; liefert `null` oder die Meldung. Ist das Spiel inzwischen vorbei (etwa nach Mitternacht
 * auf einer noch offenen Seite), sagt die Meldung das statt „hat nicht geklappt“.
 */
async function change(call: () => PromiseLike<{ data: unknown; error: unknown }>): Promise<ActionResult> {
  const { data, error } = await run(async () => {
    const result = await call();
    const ended = (result.error as { message?: unknown } | null)?.message === 'game_ended';
    return ended ? { data: 'game_ended', error: null } : result;
  });
  if (error) return error;
  return data === 'game_ended' ? INVITE_MESSAGES.ended : null;
}

/** Entfernt jemanden aus dem eigenen Spiel (M2); die Datenbank erlaubt es nur dem Ersteller und bis zum Spielende. */
export function removePlayer(gameId: string, userId: string): Promise<ActionResult> {
  return change(() => supabase.rpc('remove_player', { game: gameId, player: userId }));
}

/** Lässt eine entfernte Person wieder zu; beitreten muss sie danach selbst (M4). */
export function readmitPlayer(gameId: string, userId: string): Promise<ActionResult> {
  return change(() => supabase.rpc('readmit_player', { game: gameId, player: userId }));
}

/** Austreten aus einem Spiel, das man nicht leitet (M5). */
export function leaveGame(gameId: string): Promise<ActionResult> {
  return change(() => supabase.rpc('leave_game', { game: gameId }));
}

/** Neuer Link und Code (M6); liefert den neuen Code. */
export async function renewInvite(gameId: string): Promise<{ code: string | null; error: ActionResult }> {
  const { data, error } = await run(() => supabase.rpc('renew_invite', { game: gameId }));
  return { code: typeof data === 'string' ? data : null, error };
}
