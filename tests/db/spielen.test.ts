// Spiel starten und Felder ohne Nachweis abhaken über die Datenbank-Schnittstelle (Issue #6, Szenarien S1–S5, S7–S9,
// V13–V19, G6, G8, G10, G11). Läuft gegen die lokale Supabase (`npm run db:start`); Tom, Anna, Ben, Carla und alle
// Adressen sind erfunden. Was nur die App zeigt (Zähler, Karte, Wortlaut), prüfen tests/unit und tests/e2e.
import type { SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addPlayer,
  addTasks,
  adminClient,
  anonymousClient,
  berlinDate,
  createAccount,
  createGameFor,
  endGame,
  fullBoard,
  localSupabase,
  signedInClient,
  uniqueEmail,
  type TaskRow,
} from '../support/local-supabase';

type BoardCell = { task_id: string; row_index: number; column_index: number; checked_at: string | null };

let tomId: string;
let annaId: string;
let benId: string;
let tom: SupabaseClient;
let anna: SupabaseClient;
let ben: SupabaseClient;
let carla: SupabaseClient;
let carlaId: string;

async function account(name: string): Promise<{ client: SupabaseClient; id: string }> {
  const email = uniqueEmail(name.toLowerCase());
  const id = await createAccount(email, name);
  return { client: await signedInClient(email), id };
}

async function query<T>(sql: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: localSupabase().DB_URL });
  await client.connect();
  try {
    return (await client.query(sql, values)).rows as T[];
  } finally {
    await client.end();
  }
}

/** Ein ungestartetes Spiel von Tom mit vollem Brett, Anna und Ben als Mitspielern. */
async function readyGame(fields: Record<string, unknown> = {}, tasks?: TaskRow[]): Promise<string> {
  const gameId = await createGameFor(tomId, fields);
  const size = (fields.size as number | undefined) ?? 5;
  await addTasks(gameId, tasks ?? fullBoard(size, { freeCell: Boolean(fields.free_cell) }));
  await addPlayer(gameId, annaId);
  await addPlayer(gameId, benId);
  return gameId;
}

/** Das Brett einer Person, wie es in der Datenbank steht, nach Feld sortiert. */
async function boardOf(gameId: string, userId: string): Promise<BoardCell[]> {
  const { data, error } = await adminClient()
    .from('board_cells')
    .select('task_id, row_index, column_index, checked_at')
    .eq('game_id', gameId)
    .eq('user_id', userId)
    .order('row_index')
    .order('column_index');
  if (error) throw error;
  return data as BoardCell[];
}

async function startedAt(gameId: string): Promise<string | null> {
  const { data } = await adminClient().from('games').select('started_at').eq('id', gameId).single();
  return (data as { started_at: string | null }).started_at;
}

/** Kennung der Aufgabe mit diesem Text. */
async function taskId(gameId: string, text: string): Promise<string> {
  const { data, error } = await adminClient().from('tasks').select('id').eq('game_id', gameId).eq('text', text).single();
  if (error) throw error;
  return (data as { id: string }).id;
}

/** Text der Aufgaben in der Reihenfolge des Bretts. */
async function textsInOrder(gameId: string, board: BoardCell[]): Promise<string[]> {
  const { data } = await adminClient().from('tasks').select('id, text').eq('game_id', gameId);
  const texts = new Map(((data ?? []) as { id: string; text: string }[]).map((row) => [row.id, row.text]));
  return board.map((cell) => texts.get(cell.task_id) ?? '?');
}

/** Setzt ein Enddatum, das die Datenbank beim Ändern zu Recht ablehnt (heute oder früher); deshalb direkt (nur lokal). */
async function setEndDate(gameId: string, endsOn: string): Promise<void> {
  const client = new pg.Client({ connectionString: localSupabase().DB_URL });
  await client.connect();
  try {
    await client.query('begin');
    await client.query('set local session_replication_role = replica');
    await client.query('update public.games set ends_on = $2 where id = $1', [gameId, endsOn]);
    await client.query('commit');
  } finally {
    await client.end();
  }
}

/**
 * Eine eigene Verbindung zur Datenbank als `userId`, wie über die Schnittstelle, mit offener Transaktion. So lässt sich
 * ein Schritt anhalten, bevor er abgeschlossen ist, um zwei Geräte genau gleichzeitig zu prüfen (unabhängige Prüfung).
 */
async function sessionAs(userId: string): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: localSupabase().DB_URL });
  await client.connect();
  await client.query('begin');
  await client.query('set local role authenticated');
  await client.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: userId, role: 'authenticated' }),
  ]);
  return client;
}

/** Wartet, bis die Verbindung auf eine Sperre der anderen wartet; erst dann ist der Zusammenstoß sicher hergestellt. */
async function untilWaiting(client: pg.Client): Promise<void> {
  const pid = (client as unknown as { processID: number }).processID;
  for (let tries = 0; tries < 100; tries += 1) {
    const rows = await query<{ waiting: boolean }>(
      "select wait_event_type = 'Lock' as waiting from pg_stat_activity where pid = $1",
      [pid],
    );
    if (rows[0]?.waiting) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Die zweite Verbindung wartet nicht auf die erste.');
}

/** Führt `sql` aus und liefert den Fehler statt ihn zu werfen; danach ist die Transaktion beendet. */
async function finish(client: pg.Client, sql: string, values: unknown[] = []): Promise<string | null> {
  try {
    await client.query(sql, values);
    await client.query('commit');
    return null;
  } catch (error) {
    await client.query('rollback');
    return (error as Error).message;
  } finally {
    await client.end();
  }
}

const start = (client: SupabaseClient, gameId: string) => client.rpc('start_game', { game: gameId });
const check = (client: SupabaseClient, task: string) => client.rpc('check_cell', { task });
const uncheck = (client: SupabaseClient, task: string) => client.rpc('uncheck_cell', { task });

beforeAll(async () => {
  ({ client: tom, id: tomId } = await account('Tom'));
  ({ client: anna, id: annaId } = await account('Anna'));
  ({ client: ben, id: benId } = await account('Ben'));
  ({ client: carla, id: carlaId } = await account('Carla'));
}, 60_000);

describe('starten (erlaubt)', () => {
  it('S1 Tom startet; Anna, Ben und Tom haben je ein eigenes, gemischtes Brett mit allen Aufgaben, Freifeld frei', async () => {
    const gameId = await readyGame({ free_cell: true });
    expect((await start(tom, gameId)).error).toBeNull();
    expect(await startedAt(gameId)).not.toBeNull();
    const boards = await Promise.all([tomId, annaId, benId].map((id) => boardOf(gameId, id)));
    for (const board of boards) {
      expect(board).toHaveLength(24);
      expect(board.every((cell) => cell.checked_at === null)).toBe(true);
      expect(board.some((cell) => cell.row_index === 2 && cell.column_index === 2)).toBe(false);
      expect(new Set(board.map((cell) => cell.task_id)).size).toBe(24);
    }
    // Gemischt: Bei 24 Aufgaben gleichen sich drei Bretter praktisch nie (Wahrscheinlichkeit unter 1 zu 10^23).
    const orders = await Promise.all(boards.map((board) => textsInOrder(gameId, board)));
    expect(new Set(orders.map((order) => order.join('|'))).size).toBe(3);
  });

  it('S2 Schalter „eigene Anordnung“ aus: alle haben Toms Anordnung', async () => {
    const gameId = await readyGame({ shuffle_per_player: false });
    await start(tom, gameId);
    const expected = fullBoard(5).map((task) => task.text);
    for (const id of [tomId, annaId, benId]) {
      expect(await textsInOrder(gameId, await boardOf(gameId, id))).toEqual(expected);
    }
  });

  it('S3 Tom startet allein; Ben tritt später bei und bekommt beim Beitritt sein Brett', async () => {
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, fullBoard(3));
    expect((await start(tom, gameId)).error).toBeNull();
    expect(await boardOf(gameId, tomId)).toHaveLength(9);
    const { data: invite } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
    const joined = await ben.rpc('join_game', { invite_code: (invite as { code: string }).code });
    expect(joined.data).toMatchObject({ status: 'joined' });
    expect(await boardOf(gameId, benId)).toHaveLength(9);
  });

  it('ein zweites „Starten“ (Doppeltipp, zwei Geräte) ändert nichts', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const first = await startedAt(gameId);
    const board = await boardOf(gameId, annaId);
    expect((await start(tom, gameId)).error).toBeNull();
    expect(await startedAt(gameId)).toBe(first);
    expect(await boardOf(gameId, annaId)).toEqual(board);
  });

  it('Starten geht mit einem Enddatum heute (das Spiel läuft dann bis 23:59 Uhr)', async () => {
    const gameId = await readyGame();
    await setEndDate(gameId, berlinDate(0));
    expect((await start(tom, gameId)).error).toBeNull();
  });
});

describe('starten (verboten)', () => {
  it('V13 Anna kann das Spiel nicht starten, auch nicht direkt über die Tabelle', async () => {
    const gameId = await readyGame();
    expect((await start(anna, gameId)).error?.message).toBe('not_allowed');
    await anna.from('games').update({ started_at: new Date().toISOString() }).eq('id', gameId);
    expect(await startedAt(gameId)).toBeNull();
    expect(await boardOf(gameId, annaId)).toEqual([]);
  });

  it('Carla (nicht im Spiel) und ohne Anmeldung startet niemand', async () => {
    const gameId = await readyGame();
    expect((await start(carla, gameId)).error).not.toBeNull();
    expect((await start(anonymousClient(), gameId)).error).not.toBeNull();
    expect(await startedAt(gameId)).toBeNull();
  });

  it('V14 Tom kann nicht starten, solange ein Feld leer ist', async () => {
    const tasks = fullBoard(5).slice(1);
    const gameId = await readyGame({}, tasks);
    expect((await start(tom, gameId)).error?.message).toBe('cells_missing');
    expect(await startedAt(gameId)).toBeNull();
  });

  it('V14 bei 6×6 zählt ein Feld ohne Stichwort als leer', async () => {
    const tasks = fullBoard(6).map((task, index) => (index === 3 ? { ...task, keyword: null } : task));
    const gameId = await readyGame({ size: 6 }, tasks);
    expect((await start(tom, gameId)).error?.message).toBe('cells_missing');
    expect(await startedAt(gameId)).toBeNull();
  });

  it('G8 Enddatum schon vorbei: kein Start; mit neuem Enddatum geht es', async () => {
    const gameId = await readyGame();
    await setEndDate(gameId, berlinDate(-1));
    expect((await start(tom, gameId)).error?.message).toBe('ends_on_passed');
    expect(await startedAt(gameId)).toBeNull();
    expect((await tom.from('games').update({ ends_on: berlinDate(3) }).eq('id', gameId)).error).toBeNull();
    expect((await start(tom, gameId)).error).toBeNull();
  });
});

describe('Aufgaben unter „Nicht mehr auf dem Brett“ (G11)', () => {
  it('G11 kommen auf kein Brett und sind nach dem Start für niemanden mehr zu sehen', async () => {
    const parked: TaskRow[] = [
      { row_index: null, column_index: null, text: 'Übrig 1' },
      { row_index: null, column_index: null, text: 'Übrig 2' },
    ];
    const gameId = await readyGame({}, [...fullBoard(5), ...parked]);
    await start(tom, gameId);
    const parkedIds = [await taskId(gameId, 'Übrig 1'), await taskId(gameId, 'Übrig 2')];
    for (const id of [tomId, annaId, benId]) {
      const board = await boardOf(gameId, id);
      expect(board).toHaveLength(25);
      expect(board.map((cell) => cell.task_id)).not.toEqual(expect.arrayContaining([parkedIds[0]]));
    }
    for (const client of [tom, anna]) {
      const { data } = await client.from('tasks').select('text').eq('game_id', gameId);
      expect((data as { text: string }[]).map((row) => row.text)).not.toContain('Übrig 1');
      expect(data).toHaveLength(25);
    }
  });

  it('vor dem Start sieht Anna bei „Aufgaben vorher sichtbar“ die Aufgaben auf dem Brett, aber nicht die übrigen', async () => {
    const gameId = await readyGame({ tasks_visible_before_start: true }, [
      ...fullBoard(5),
      { row_index: null, column_index: null, text: 'Übrig' },
    ]);
    const { data } = await anna.from('tasks').select('text').eq('game_id', gameId);
    expect(data).toHaveLength(25);
    expect((data as { text: string }[]).map((row) => row.text)).not.toContain('Übrig');
  });

  it('Gegenprobe: vor dem Start sieht Tom sie weiter', async () => {
    const gameId = await readyGame({}, [{ row_index: null, column_index: null, text: 'Übrig' }]);
    const { data } = await tom.from('tasks').select('text').eq('game_id', gameId);
    expect(data).toEqual([{ text: 'Übrig' }]);
  });
});

describe('abhaken und zurücknehmen (erlaubt)', () => {
  it('S4 Anna hakt ein Feld ohne Nachweis ab; der Zeitpunkt ist gespeichert', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    const before = Date.now();
    const { data, error } = await check(anna, task);
    expect(error).toBeNull();
    const cell = (await boardOf(gameId, annaId)).find((entry) => entry.task_id === task);
    expect(cell?.checked_at).not.toBeNull();
    expect(data).toBe(cell?.checked_at);
    expect(Date.parse(cell!.checked_at!)).toBeGreaterThanOrEqual(before - 5_000);
    // Nur Annas Brett ändert sich.
    expect((await boardOf(gameId, benId)).every((entry) => entry.checked_at === null)).toBe(true);
  });

  it('S5 Anna nimmt den Haken zurück; das Feld ist wieder offen', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    await check(anna, task);
    expect((await uncheck(anna, task)).error).toBeNull();
    expect((await boardOf(gameId, annaId)).find((entry) => entry.task_id === task)?.checked_at).toBeNull();
  });

  it('Tom spielt mit und hakt auf seinem Brett ab', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 1');
    expect((await check(tom, task)).error).toBeNull();
    expect((await boardOf(gameId, tomId)).find((entry) => entry.task_id === task)?.checked_at).not.toBeNull();
  });

  it('S8 Tom korrigiert nach dem Start eine Aufgabe; Annas Haken bleibt, sie sieht den neuen Text', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    await check(anna, task);
    expect((await tom.from('tasks').update({ text: 'Glühwein getrunken' }).eq('id', task)).error).toBeNull();
    expect((await boardOf(gameId, annaId)).find((entry) => entry.task_id === task)?.checked_at).not.toBeNull();
    const { data } = await anna.from('tasks').select('text').eq('id', task).single();
    expect(data).toEqual({ text: 'Glühwein getrunken' });
  });
});

describe('Grenzfälle', () => {
  it('G6 Anna hakt dasselbe Feld gleichzeitig auf zwei Geräten ab: ein Haken, der erste Zeitpunkt bleibt', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    const results = await Promise.all([check(anna, task), check(anna, task)]);
    expect(results.map((result) => result.error)).toEqual([null, null]);
    const first = (await boardOf(gameId, annaId)).find((entry) => entry.task_id === task)?.checked_at;
    expect(results.map((result) => result.data)).toEqual([first, first]);
    await check(anna, task);
    expect((await boardOf(gameId, annaId)).find((entry) => entry.task_id === task)?.checked_at).toBe(first);
    expect((await boardOf(gameId, annaId)).filter((entry) => entry.checked_at !== null)).toHaveLength(1);
  });

  it('Zurücknehmen eines schon offenen Felds ändert nichts', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    expect((await uncheck(anna, task)).error).toBeNull();
    expect((await boardOf(gameId, annaId)).every((entry) => entry.checked_at === null)).toBe(true);
  });

  it('S9 Anna tritt aus und wieder bei: neues, leeres, neu gemischtes Brett', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    await check(anna, task);
    const before = await boardOf(gameId, annaId);
    expect((await anna.rpc('leave_game', { game: gameId })).error).toBeNull();
    expect(await boardOf(gameId, annaId)).toEqual([]);
    const { data: invite } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
    await anna.rpc('join_game', { invite_code: (invite as { code: string }).code });
    const after = await boardOf(gameId, annaId);
    expect(after).toHaveLength(25);
    expect(after.every((entry) => entry.checked_at === null)).toBe(true);
    expect(await textsInOrder(gameId, after)).not.toEqual(await textsInOrder(gameId, before));
  });

  it('G10 Ben wird entfernt: sein Brett und seine Haken sind weg', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    await check(ben, await taskId(gameId, 'Aufgabe 7'));
    expect((await tom.rpc('remove_player', { game: gameId, player: benId })).error).toBeNull();
    expect(await boardOf(gameId, benId)).toEqual([]);
  });
});

describe('gleichzeitig auf zwei Geräten (unabhängige Prüfung)', () => {
  /** Startet als Tom, ohne abzuschließen; die Bretter sind dann verteilt, aber noch für niemanden sichtbar. */
  async function startHalfway(gameId: string): Promise<pg.Client> {
    const starting = await sessionAs(tomId);
    await starting.query('select public.start_game($1)', [gameId]);
    return starting;
  }

  it('Tom leert auf dem iPad ein Feld, während der Start vom Handy läuft: kein Loch in den Brettern', async () => {
    const gameId = await readyGame();
    const task = await taskId(gameId, 'Aufgabe 7');
    const starting = await startHalfway(gameId);
    const clearing = await sessionAs(tomId);
    const cleared = finish(clearing, 'delete from public.tasks where id = $1', [task]);
    await untilWaiting(clearing);
    expect(await finish(starting, 'select 1')).toBeNull();
    expect(await cleared).toBe('game_started');
    for (const id of [tomId, annaId, benId]) expect(await boardOf(gameId, id)).toHaveLength(25);
    expect(await taskId(gameId, 'Aufgabe 7')).toBe(task);
  });

  it('Tom tauscht auf dem iPad zwei Felder, während der Start vom Handy läuft: der Tausch wird abgelehnt', async () => {
    const gameId = await readyGame({ shuffle_per_player: false });
    const starting = await startHalfway(gameId);
    const swapping = await sessionAs(tomId);
    const swapped = finish(swapping, 'select public.swap_cells($1, 0, 0, 0, 1)', [gameId]);
    await untilWaiting(swapping);
    expect(await finish(starting, 'select 1')).toBeNull();
    expect(await swapped).not.toBeNull();
    const { data } = await adminClient().from('tasks').select('text, row_index, column_index').eq('game_id', gameId);
    const placed = new Map(((data ?? []) as { text: string; row_index: number; column_index: number }[]).map(
      (row) => [row.text, `${row.row_index}/${row.column_index}`],
    ));
    expect([placed.get('Aufgabe 1'), placed.get('Aufgabe 2')]).toEqual(['0/0', '0/1']);
    await addPlayer(gameId, carlaId);
    expect(await textsInOrder(gameId, await boardOf(gameId, carlaId))).toEqual(
      await textsInOrder(gameId, await boardOf(gameId, annaId)),
    );
  });

  it('Tom startet, während der Tausch vom iPad noch läuft: alle Bretter haben die getauschte Anordnung', async () => {
    const gameId = await readyGame({ shuffle_per_player: false });
    const swapping = await sessionAs(tomId);
    await swapping.query('select public.swap_cells($1, 0, 0, 0, 1)', [gameId]);
    const starting = await sessionAs(tomId);
    const started = finish(starting, 'select public.start_game($1)', [gameId]);
    // Vor der Korrektur wartete der Start nicht auf den Tausch; deshalb genügt auch, dass er schon fertig ist.
    await Promise.race([started, untilWaiting(starting)]);
    expect(await finish(swapping, 'select 1')).toBeNull();
    expect(await started).toBeNull();
    const anna1 = await textsInOrder(gameId, await boardOf(gameId, annaId));
    expect(anna1.slice(0, 2)).toEqual(['Aufgabe 2', 'Aufgabe 1']);
    await addPlayer(gameId, carlaId);
    expect(await textsInOrder(gameId, await boardOf(gameId, carlaId))).toEqual(anna1);
  });

  it('Gegenprobe: Leert Tom ein Feld kurz vor dem Start, startet das Spiel nicht, und es fehlt nichts', async () => {
    const gameId = await readyGame();
    const clearing = await sessionAs(tomId);
    await clearing.query('delete from public.tasks where id = $1', [await taskId(gameId, 'Aufgabe 7')]);
    const starting = await sessionAs(tomId);
    const started = finish(starting, 'select public.start_game($1)', [gameId]);
    await untilWaiting(starting);
    expect(await finish(clearing, 'select 1')).toBeNull();
    expect(await started).toBe('cells_missing');
    expect(await startedAt(gameId)).toBeNull();
  });

  it('Gegenprobe: Ein Konto lässt sich auch mit laufendem Spiel löschen, samt Spiel und Aufgaben', async () => {
    const { client: hans, id: hansId } = await account('Hans');
    const gameId = await createGameFor(hansId);
    await addTasks(gameId, fullBoard(5));
    await addPlayer(gameId, annaId);
    expect((await start(hans, gameId)).error).toBeNull();
    expect(await boardOf(gameId, annaId)).toHaveLength(25);
    expect((await adminClient().auth.admin.deleteUser(hansId)).error).toBeNull();
    expect((await adminClient().from('tasks').select('id').eq('game_id', gameId)).data).toEqual([]);
    expect(await boardOf(gameId, annaId)).toEqual([]);
  });

  it('Carla tritt bei, während Tom startet: sie bekommt genau ein volles Brett', async () => {
    const gameId = await readyGame();
    const { data } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
    const starting = await startHalfway(gameId);
    const joining = await sessionAs(carlaId);
    const joined = finish(joining, 'select public.join_game($1)', [(data as { code: string }).code]);
    await untilWaiting(joining);
    expect(await finish(starting, 'select 1')).toBeNull();
    expect(await joined).toBeNull();
    expect(await boardOf(gameId, carlaId)).toHaveLength(25);
  });

  it('Tom startet, während Carla beitritt: sie bekommt genau ein volles Brett', async () => {
    const gameId = await readyGame();
    const { data } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
    const joining = await sessionAs(carlaId);
    await joining.query('select public.join_game($1)', [(data as { code: string }).code]);
    const starting = await sessionAs(tomId);
    const started = finish(starting, 'select public.start_game($1)', [gameId]);
    await untilWaiting(starting);
    expect(await finish(joining, 'select 1')).toBeNull();
    expect(await started).toBeNull();
    expect(await boardOf(gameId, carlaId)).toHaveLength(25);
  });
});

describe('abhaken (verboten)', () => {
  it('V15 vor dem Start lässt sich nichts abhaken', async () => {
    const gameId = await readyGame();
    expect((await check(anna, await taskId(gameId, 'Aufgabe 7'))).error?.message).toBe('game_not_started');
  });

  it('V15 nach dem Ende lässt sich nichts abhaken oder zurücknehmen', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const checked = await taskId(gameId, 'Aufgabe 7');
    const open = await taskId(gameId, 'Aufgabe 8');
    await check(anna, checked);
    await endGame(gameId);
    expect((await check(anna, open)).error?.message).toBe('game_ended');
    expect((await uncheck(anna, checked)).error?.message).toBe('game_ended');
    const board = await boardOf(gameId, annaId);
    expect(board.find((entry) => entry.task_id === checked)?.checked_at).not.toBeNull();
    expect(board.find((entry) => entry.task_id === open)?.checked_at).toBeNull();
  });

  it('V16 Anna hakt auf Bens Brett nichts ab und nimmt dort nichts zurück, auch nicht direkt über die Tabelle', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    await check(ben, task);
    await anna.from('board_cells').update({ checked_at: null }).eq('game_id', gameId).eq('user_id', benId);
    await anna.from('board_cells').delete().eq('game_id', gameId).eq('user_id', benId);
    expect((await boardOf(gameId, benId)).find((entry) => entry.task_id === task)?.checked_at).not.toBeNull();
    expect(await boardOf(gameId, benId)).toHaveLength(25);
  });

  it('V17 ein Feld mit Foto, Video oder Bestätigung lässt sich hier nicht abhaken', async () => {
    const tasks = fullBoard(5).map((task, index) => ({
      ...task,
      proof_types: [['photo'], ['video'], ['confirmation'], ['photo', 'confirmation']][index] ?? ['none'],
    }));
    const gameId = await readyGame({}, tasks);
    await start(tom, gameId);
    for (const text of ['Aufgabe 1', 'Aufgabe 2', 'Aufgabe 3', 'Aufgabe 4']) {
      expect((await check(anna, await taskId(gameId, text))).error?.message, text).toBe('proof_required');
    }
    expect((await boardOf(gameId, annaId)).every((entry) => entry.checked_at === null)).toBe(true);
  });

  it('V18 Carla (nicht im Spiel) und ein entfernter Ben sehen keine Bretter und haken nichts ab', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    await tom.rpc('remove_player', { game: gameId, player: benId });
    for (const client of [carla, ben, anonymousClient()]) {
      expect((await client.from('board_cells').select('task_id').eq('game_id', gameId)).data ?? []).toEqual([]);
      expect((await check(client, await taskId(gameId, 'Aufgabe 7'))).error).not.toBeNull();
    }
  });

  it('S7 Gegenprobe zu V18: Anna sieht Bens Brett samt Haken', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const task = await taskId(gameId, 'Aufgabe 7');
    await check(ben, task);
    const { data } = await anna.from('board_cells').select('task_id, checked_at').eq('game_id', gameId).eq('user_id', benId);
    expect(data).toHaveLength(25);
    expect((data as BoardCell[]).find((entry) => entry.task_id === task)?.checked_at).not.toBeNull();
  });

  it('V19 niemand sortiert sein Brett nach dem Start um oder lässt es neu mischen', async () => {
    const gameId = await readyGame();
    await start(tom, gameId);
    const board = await boardOf(gameId, annaId);
    const [first, second] = board;
    await anna
      .from('board_cells')
      .update({ row_index: second!.row_index, column_index: second!.column_index })
      .eq('task_id', first!.task_id);
    await anna.from('board_cells').insert({ game_id: gameId, user_id: annaId, task_id: first!.task_id, row_index: 0, column_index: 0 });
    await anna.from('board_cells').update({ checked_at: new Date().toISOString() }).eq('user_id', annaId);
    expect((await start(tom, gameId)).error).toBeNull();
    expect(await boardOf(gameId, annaId)).toEqual(board);
  });
});

describe('Rechte in der Datenbank selbst', () => {
  it('an den Brettern haben angemeldete Personen nur Leserechte', async () => {
    const rows = await query<{ grantee: string; privileges: string }>(`
      select grantee, string_agg(privilege_type, ',' order by privilege_type) as privileges
      from information_schema.role_table_grants
      where table_schema = 'public' and table_name = 'board_cells' and grantee in ('anon', 'authenticated')
      group by grantee`);
    expect(rows).toEqual([{ grantee: 'authenticated', privileges: 'SELECT' }]);
  });

  it('die Hilfsfunktionen zum Mischen sind über die Schnittstelle nicht aufrufbar', async () => {
    const rows = await query<{ name: string; allowed: boolean }>(`
      select p.proname as name, has_function_privilege('authenticated', p.oid, 'execute')
        or has_function_privilege('anon', p.oid, 'execute') as allowed
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('deal_board', 'deal_boards_on_start', 'deal_board_on_join', 'own_open_cell')
      order by p.proname`);
    expect(rows).toEqual([
      { name: 'deal_board', allowed: false },
      { name: 'deal_board_on_join', allowed: false },
      { name: 'deal_boards_on_start', allowed: false },
      { name: 'own_open_cell', allowed: false },
    ]);
  });
});
