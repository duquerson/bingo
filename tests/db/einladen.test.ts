// Einladen und Beitreten über die Datenbank-Schnittstelle (Issue #36, Szenarien E2, E4–E7, V1–V6, G1, G2).
// Läuft gegen die lokale Supabase (`npm run db:start`); Tom, Anna, Ben, Carla, Dora und alle Adressen sind erfunden.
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
  localSupabase,
  signedInClient,
  startGame,
  uniqueEmail,
} from '../support/local-supabase';

type Preview = {
  status: string;
  game_id?: string;
  title?: string;
  size?: number;
  ends_on?: string | null;
  creator_name?: string;
  name_taken?: boolean;
};
type Joined = { status: string; game_id?: string };

let tomId: string;
let annaId: string;
let benId: string;
let tom: SupabaseClient;
let anna: SupabaseClient;
let secondBen: SupabaseClient;
let carla: SupabaseClient;
let dora: SupabaseClient;
let doraId: string;
/** Kennungen erfundener Konten, um Spiele bis an die Grenze von 30 Mitspielern zu füllen. */
let crowd: string[] = [];

/** Ein frisch angemeldetes Konto mit Namen; liefert Zugang und Kennung. */
async function account(name: string): Promise<{ client: SupabaseClient; id: string }> {
  const email = uniqueEmail(name.toLowerCase());
  const id = await createAccount(email, name);
  return { client: await signedInClient(email), id };
}

async function codeOf(gameId: string): Promise<string> {
  const { data, error } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
  if (error) throw error;
  return (data as { code: string }).code;
}

async function playersOf(gameId: string): Promise<string[]> {
  const { data } = await adminClient().from('players').select('user_id').eq('game_id', gameId);
  return ((data ?? []) as { user_id: string }[]).map((row) => row.user_id);
}

async function preview(client: SupabaseClient, code: string): Promise<Preview> {
  const { data, error } = await client.rpc('invite_preview', { invite_code: code });
  if (error) throw error;
  return data as Preview;
}

async function join(client: SupabaseClient, code: string): Promise<Joined> {
  const { data, error } = await client.rpc('join_game', { invite_code: code });
  if (error) throw error;
  return data as Joined;
}

/** Ein Code in der richtigen Form, den es (sehr wahrscheinlich) nicht gibt. */
function unknownCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

/** Füllt ein Spiel mit erfundenen Mitspielern auf, bis es `total` Mitspieler hat (Ersteller eingeschlossen). */
async function fillUpTo(gameId: string, total: number) {
  const missing = total - (await playersOf(gameId)).length;
  const rows = crowd.slice(0, missing).map((userId) => ({ game_id: gameId, user_id: userId }));
  const { error } = await adminClient().from('players').insert(rows);
  if (error) throw error;
}

beforeAll(async () => {
  ({ client: tom, id: tomId } = await account('Tom'));
  ({ client: anna, id: annaId } = await account('Anna'));
  ({ id: benId } = await account('Ben'));
  ({ client: secondBen } = await account('ben'));
  ({ client: carla } = await account('Carla'));
  ({ client: dora, id: doraId } = await account('Dora'));
  crowd = await Promise.all(Array.from({ length: 29 }, (_, index) => createAccount(uniqueEmail(`gast${index}`), `Gast ${index}`)));
}, 60_000);

describe('Code', () => {
  it('jedes Spiel hat einen Code aus 6 Zeichen ohne 0/O und 1/I', async () => {
    const gameId = await createGameFor(tomId);
    expect(await codeOf(gameId)).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it('auch ein in der App angelegtes Spiel hat sofort einen Code', async () => {
    const { data } = await tom.from('games').insert({ title: 'Hüttenabend', size: 3 }).select('id').single();
    expect(await codeOf((data as { id: string }).id)).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it('verschiedene Spiele haben verschiedene Codes', async () => {
    const ids = await Promise.all([createGameFor(tomId), createGameFor(tomId), createGameFor(tomId)]);
    const codes = await Promise.all(ids.map(codeOf));
    expect(new Set(codes).size).toBe(3);
  });

  it('E1 der Ersteller liest den Code seines Spiels', async () => {
    const gameId = await createGameFor(tomId);
    const { data } = await tom.from('game_invites').select('code').eq('game_id', gameId);
    expect(data).toEqual([{ code: await codeOf(gameId) }]);
  });

  it('Mitspieler und Fremde lesen den Code nicht direkt aus der Datenbank', async () => {
    const gameId = await createGameFor(tomId);
    await addPlayer(gameId, annaId);
    expect((await anna.from('game_invites').select('code').eq('game_id', gameId)).data).toEqual([]);
    expect((await carla.from('game_invites').select('code')).data).toEqual([]);
  });

  it('niemand ändert oder setzt einen Code über die Schnittstelle', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    await tom.from('game_invites').update({ code: 'AAAAAA' }).eq('game_id', gameId);
    expect(await codeOf(gameId)).toBe(code);
    const inserted = await carla.from('game_invites').insert({ game_id: gameId, code: 'BBBBBB' });
    expect(inserted.error).not.toBeNull();
  });
});

describe('beitreten (erlaubt)', () => {
  it('E2 Anna sieht die Einladung und tritt mit „Beitreten“ bei; das Spiel steht in „Meine Spiele“', async () => {
    const gameId = await createGameFor(tomId, { ends_on: berlinDate(30) });
    const code = await codeOf(gameId);
    expect(await preview(anna, code)).toEqual({
      status: 'ok',
      game_id: gameId,
      title: 'Skiurlaub 2027',
      size: 5,
      ends_on: berlinDate(30),
      creator_name: 'Tom',
      name_taken: false,
    });
    expect(await join(anna, code)).toEqual({ status: 'joined', game_id: gameId });
    expect(await playersOf(gameId)).toContain(annaId);
    const { data } = await anna.from('games').select('id').eq('id', gameId);
    expect(data).toEqual([{ id: gameId }]);
  });

  it('E4 der Code klein eingegeben gilt genauso', async () => {
    const gameId = await createGameFor(tomId);
    const code = (await codeOf(gameId)).toLowerCase();
    expect((await preview(anna, code)).status).toBe('ok');
    expect(await join(anna, code)).toEqual({ status: 'joined', game_id: gameId });
  });

  it('E5 Dora tritt bei, während das Spiel läuft', async () => {
    const gameId = await createGameFor(tomId, { ends_on: berlinDate(5) });
    await startGame(gameId);
    expect(await join(dora, await codeOf(gameId))).toEqual({ status: 'joined', game_id: gameId });
    expect(await playersOf(gameId)).toContain(doraId);
  });

  it('E6 ein zweiter Ben bekommt den Hinweis auf den gleichen Namen und tritt trotzdem bei', async () => {
    const gameId = await createGameFor(tomId);
    await addPlayer(gameId, benId);
    const code = await codeOf(gameId);
    expect((await preview(secondBen, code)).name_taken).toBe(true);
    expect((await preview(anna, code)).name_taken).toBe(false);
    expect((await join(secondBen, code)).status).toBe('joined');
  });

  it('E7 Anna ist schon dabei und landet direkt im Spiel', async () => {
    const gameId = await createGameFor(tomId);
    await addPlayer(gameId, annaId);
    const code = await codeOf(gameId);
    expect(await preview(anna, code)).toEqual({ status: 'member', game_id: gameId });
    expect(await join(anna, code)).toEqual({ status: 'member', game_id: gameId });
    expect(await preview(tom, code)).toEqual({ status: 'member', game_id: gameId });
  });

  it('Beigetretene sehen die Aufgaben vor dem Start erst, wenn der Schalter an ist (Regel aus #33)', async () => {
    const gameId = await createGameFor(tomId);
    await addTasks(gameId, [{ row_index: 0, column_index: 0, text: 'Kopfstand mit Skiern' }]);
    await join(anna, await codeOf(gameId));
    expect((await anna.from('tasks').select('text').eq('game_id', gameId)).data).toEqual([]);
    await adminClient().from('games').update({ tasks_visible_before_start: true }).eq('id', gameId);
    expect((await anna.from('tasks').select('text').eq('game_id', gameId)).data).toEqual([{ text: 'Kopfstand mit Skiern' }]);
  });
});

describe('beitreten (verboten)', () => {
  it('V1 Carla rät einen Code: sieht nichts und tritt nicht bei', async () => {
    const code = unknownCode();
    expect(await preview(carla, code)).toEqual({ status: 'invalid' });
    expect(await join(carla, code)).toEqual({ status: 'invalid' });
  });

  it('V1 Carla fragt Spiele, Mitspieler und Codes direkt ab: sieht nichts und trägt sich nicht selbst ein', async () => {
    const gameId = await createGameFor(tomId);
    expect((await carla.from('games').select('id').eq('id', gameId)).data).toEqual([]);
    expect((await carla.from('game_invites').select('code')).data).toEqual([]);
    const { data: carlaUser } = await carla.auth.getUser();
    const inserted = await carla.from('players').insert({ game_id: gameId, user_id: carlaUser.user!.id });
    expect(inserted.error).not.toBeNull();
    expect(await playersOf(gameId)).toEqual([tomId]);
  });

  it('V1 Codes lassen sich nicht in großer Zahl durchprobieren', async () => {
    const { client: eve } = await account('Eve');
    const gameId = await createGameFor(tomId);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await preview(eve, unknownCode())).status).toBe('invalid');
    }
    // Nach 10 Fehlversuchen hilft auch der richtige Code vorerst nicht mehr, über beide Wege.
    const code = await codeOf(gameId);
    expect(await preview(eve, code)).toEqual({ status: 'too_many_attempts' });
    expect(await join(eve, code)).toEqual({ status: 'too_many_attempts' });
    expect(await playersOf(gameId)).toEqual([tomId]);
  });

  it('richtige Codes zählen nicht als Fehlversuch', async () => {
    const { client: frieda } = await account('Frieda');
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    for (let attempt = 0; attempt < 12; attempt += 1) expect((await preview(frieda, code)).status).toBe('ok');
    expect((await join(frieda, code)).status).toBe('joined');
  });

  it('V2 ohne Anmeldung liefert die Datenbank weder Titel noch Namen', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    const guest = anonymousClient();
    const previewed = await guest.rpc('invite_preview', { invite_code: code });
    expect(previewed.data).toBeNull();
    expect(previewed.error).not.toBeNull();
    const joined = await guest.rpc('join_game', { invite_code: code });
    expect(joined.error).not.toBeNull();
    expect((await guest.from('game_invites').select('code')).data ?? []).toEqual([]);
    expect(await playersOf(gameId)).toEqual([tomId]);
  });

  it('V3 wer nur die Einladung ansieht, ist kein Mitspieler und sieht keine Aufgaben', async () => {
    const gameId = await createGameFor(tomId, { tasks_visible_before_start: true });
    await addTasks(gameId, [{ row_index: 0, column_index: 0, text: 'Kopfstand mit Skiern' }]);
    await preview(carla, await codeOf(gameId));
    expect(await playersOf(gameId)).toEqual([tomId]);
    expect((await carla.from('games').select('id').eq('id', gameId)).data).toEqual([]);
    expect((await carla.from('tasks').select('text').eq('game_id', gameId)).data).toEqual([]);
  });

  it('V4 Spiel vorbei: Meldung statt Beitritt', async () => {
    const gameId = await createGameFor(tomId, { ends_on: berlinDate(3) });
    await endGame(gameId);
    const code = await codeOf(gameId);
    expect(await preview(anna, code)).toEqual({ status: 'ended' });
    expect(await join(anna, code)).toEqual({ status: 'ended' });
    expect(await playersOf(gameId)).not.toContain(annaId);
  });

  it('ein nie gestartetes Spiel mit vergangenem Enddatum ist noch in Vorbereitung; Beitreten geht', async () => {
    const gameId = await createGameFor(tomId, { ends_on: berlinDate(3) });
    // Enddatum nachträglich in die Vergangenheit, wie es nach Ablauf der Tage von selbst passiert; ein vergangenes
    // Enddatum lehnt die Datenbank zu Recht ab, deshalb direkt über Postgres (nur lokal).
    const client = new pg.Client({ connectionString: localSupabase().DB_URL });
    await client.connect();
    await client.query('begin');
    await client.query('set local session_replication_role = replica');
    await client.query('update public.games set ends_on = $2 where id = $1', [gameId, berlinDate(-1)]);
    await client.query('commit');
    await client.end();
    expect((await join(anna, await codeOf(gameId))).status).toBe('joined');
  });

  it('V5 30 Mitspieler erreicht: „voll“, kein Beitritt', async () => {
    const gameId = await createGameFor(tomId);
    await fillUpTo(gameId, 30);
    const code = await codeOf(gameId);
    expect(await preview(anna, code)).toEqual({ status: 'full' });
    expect(await join(anna, code)).toEqual({ status: 'full' });
    expect(await playersOf(gameId)).toHaveLength(30);
  });

  it('V5 der 30. Mitspieler kommt noch rein', async () => {
    const gameId = await createGameFor(tomId);
    await fillUpTo(gameId, 29);
    expect((await join(anna, await codeOf(gameId))).status).toBe('joined');
    expect(await playersOf(gameId)).toHaveLength(30);
  });

  it('V6 Tom hat das Spiel gelöscht: Einladung gilt nicht mehr', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    await tom.from('games').delete().eq('id', gameId);
    expect(await preview(anna, code)).toEqual({ status: 'invalid' });
    expect(await join(anna, code)).toEqual({ status: 'invalid' });
  });
});

describe('Grenzfälle', () => {
  it('G1 Anna tippt zweimal schnell „Beitreten“: nur eine Mitgliedschaft', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    const results = await Promise.all([join(anna, code), join(anna, code)]);
    expect(results.map((result) => result.status).sort()).toEqual(['joined', 'member']);
    expect((await playersOf(gameId)).filter((id) => id === annaId)).toHaveLength(1);
  });

  it('G2 zwei treten gleichzeitig als 30. und 31. bei: genau eine kommt rein', async () => {
    const gameId = await createGameFor(tomId);
    await fillUpTo(gameId, 29);
    const code = await codeOf(gameId);
    const results = await Promise.all([join(anna, code), join(dora, code)]);
    expect(results.map((result) => result.status).sort()).toEqual(['full', 'joined']);
    expect(await playersOf(gameId)).toHaveLength(30);
  });
});

describe('Befunde der unabhängigen Prüfung', () => {
  it('Befund 5: nach 10 Fehlversuchen kommt ein Mitspieler mit dem Code seines Spiels trotzdem hinein (E7)', async () => {
    const { client: gerd, id: gerdId } = await account('Gerd');
    const gameId = await createGameFor(tomId);
    await addPlayer(gameId, gerdId);
    for (let attempt = 0; attempt < 10; attempt += 1) await preview(gerd, unknownCode());
    const code = await codeOf(gameId);
    expect(await preview(gerd, code)).toEqual({ status: 'member', game_id: gameId });
    expect(await join(gerd, code)).toEqual({ status: 'member', game_id: gameId });
  });

  it('Befund 8: niemand liest, schreibt oder löscht Fehlversuche über die Schnittstelle', async () => {
    const { client: hans, id: hansId } = await account('Hans');
    await preview(hans, unknownCode());
    const count = async () =>
      (await adminClient().from('invite_attempts').select('user_id', { count: 'exact', head: true }).eq('user_id', hansId)).count;
    expect(await count()).toBe(1);
    expect((await hans.from('invite_attempts').select('user_id')).data ?? []).toEqual([]);
    await hans.from('invite_attempts').delete().eq('user_id', hansId);
    expect(await count()).toBe(1);
    expect((await hans.from('invite_attempts').insert({ user_id: hansId })).error).not.toBeNull();
  });

  it('Befund 8: auch der Ersteller löscht den Code seines Spiels nicht', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    await tom.from('game_invites').delete().eq('game_id', gameId);
    expect(await codeOf(gameId)).toBe(code);
  });

  it('Befund 8: die Hilfsfunktionen sind nicht direkt aufrufbar', async () => {
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    expect((await anna.rpc('find_invite', { invite_code: code, lock: true })).error).not.toBeNull();
    expect((await anna.rpc('invite_attempts_exceeded')).error).not.toBeNull();
    expect((await anna.rpc('new_invite_code')).error).not.toBeNull();
  });

  it('Befund 9: auch gleichzeitig abgeschickte falsche Codes zählen höchstens 10-mal', async () => {
    const { client: ida } = await account('Ida');
    const results = await Promise.all(Array.from({ length: 20 }, () => preview(ida, unknownCode())));
    expect(results.filter((result) => result.status === 'invalid').length).toBe(10);
  });
});

