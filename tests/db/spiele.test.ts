// Rechte und Regeln für Spiele über die Datenbank-Schnittstelle (Issue #32, Szenarien A2, A4–A7, V1–V5, G1, G4).
// Läuft gegen die lokale Supabase (`npm run db:start`); Tom, Anna und Carla sind erfunden.
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addPlayer,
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

let tomId: string;
let annaId: string;
let carlaId: string;
let tom: SupabaseClient;
let anna: SupabaseClient;
let carla: SupabaseClient;

async function gameInDatabase(id: string) {
  const { data } = await adminClient().from('games').select('*').eq('id', id).maybeSingle();
  return data as Record<string, unknown> | null;
}

/** Ein Spiel von Tom mit Anna als Mitspielerin. */
async function tomsGame(fields: Record<string, unknown> = {}) {
  const id = await createGameFor(tomId, fields);
  await addPlayer(id, annaId);
  return id;
}

beforeAll(async () => {
  const emails = [uniqueEmail('tom'), uniqueEmail('anna'), uniqueEmail('carla')] as const;
  tomId = await createAccount(emails[0], 'Tom');
  annaId = await createAccount(emails[1], 'Anna');
  carlaId = await createAccount(emails[2], 'Carla');
  tom = await signedInClient(emails[0]);
  anna = await signedInClient(emails[1]);
  carla = await signedInClient(emails[2]);
});

describe('anlegen (erlaubt)', () => {
  it('A2 Tom legt ein Spiel an und ist darin automatisch Mitspieler', async () => {
    const { data, error } = await tom.from('games').insert({ title: 'Skiurlaub 2027', size: 5 }).select().single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      creator_id: tomId,
      title: 'Skiurlaub 2027',
      size: 5,
      free_cell: false,
      shuffle_per_player: true,
      tasks_visible_before_start: false,
      default_proof_types: ['none'],
      ends_on: null,
      started_at: null,
    });
    const players = await tom.from('players').select('user_id').eq('game_id', data.id);
    expect(players.data).toEqual([{ user_id: tomId }]);
  });

  it('Tom legt ein Spiel mit allen Einstellungen an', async () => {
    const { error } = await tom.from('games').insert({
      title: 'Hüttenabend',
      size: 7,
      free_cell: true,
      shuffle_per_player: false,
      tasks_visible_before_start: true,
      default_proof_types: ['photo', 'confirmation'],
      ends_on: berlinDate(10),
    });
    expect(error).toBeNull();
  });

  it('G4 dasselbe Spiel zweimal abgeschickt (z. B. nach Funkloch) entsteht nur einmal', async () => {
    const id = randomUUID();
    expect((await tom.from('games').insert({ id, title: 'Skiurlaub 2027', size: 5 })).error).toBeNull();
    const second = await tom.from('games').insert({ id, title: 'Skiurlaub 2027', size: 5 });
    expect(second.error?.code).toBe('23505');
    const { count } = await adminClient().from('games').select('id', { count: 'exact', head: true }).eq('id', id);
    expect(count).toBe(1);
  });
});

describe('anlegen (verboten)', () => {
  it('Tom legt kein Spiel im Namen von Anna an', async () => {
    const { error } = await tom.from('games').insert({ title: 'Untergeschoben', size: 5, creator_id: annaId });
    expect(error).not.toBeNull();
  });

  it('Tom legt kein schon gestartetes Spiel an', async () => {
    const { error } = await tom.from('games').insert({ title: 'Schon los', size: 5, started_at: new Date().toISOString() });
    expect(error).not.toBeNull();
  });

  it('ohne Anmeldung legt niemand ein Spiel an', async () => {
    const { error } = await anonymousClient().from('games').insert({ title: 'Anonym', size: 5 });
    expect(error).not.toBeNull();
  });

  it('Tom nimmt niemanden selbst als Mitspieler auf (Einladen kommt mit #36)', async () => {
    const id = await createGameFor(tomId);
    const { error } = await tom.from('players').insert({ game_id: id, user_id: carlaId });
    expect(error).not.toBeNull();
  });
});

describe('Regeln für die Einstellungen', () => {
  it('V4 leerer Titel oder nur Leerzeichen werden abgelehnt', async () => {
    expect((await tom.from('games').insert({ title: '', size: 5 })).error).not.toBeNull();
    expect((await tom.from('games').insert({ title: '   ', size: 5 })).error).not.toBeNull();
  });

  it('Größen außerhalb von 3×3 bis 7×7 werden abgelehnt', async () => {
    expect((await tom.from('games').insert({ title: 'Zu klein', size: 2 })).error).not.toBeNull();
    expect((await tom.from('games').insert({ title: 'Zu groß', size: 8 })).error).not.toBeNull();
  });

  it('Freifeld bei gerader Größe wird abgelehnt', async () => {
    expect((await tom.from('games').insert({ title: 'Vier', size: 4, free_cell: true })).error).not.toBeNull();
  });

  it('G1 von 5×5 mit Freifeld auf 4×4: geht nur zusammen mit Freifeld aus', async () => {
    const id = await tomsGame({ free_cell: true });
    expect((await tom.from('games').update({ size: 4 }).eq('id', id)).error).not.toBeNull();
    expect((await tom.from('games').update({ size: 4, free_cell: false }).eq('id', id)).error).toBeNull();
    expect(await gameInDatabase(id)).toMatchObject({ size: 4, free_cell: false });
  });

  it('N6 unbekannter Nachweis, „Keiner“ mit „Foto“ oder gar kein Häkchen werden abgelehnt', async () => {
    for (const types of [['stempel'], ['none', 'photo'], [], ['photo', 'photo']]) {
      const { error } = await tom.from('games').insert({ title: 'X', size: 5, default_proof_types: types });
      expect(error, JSON.stringify(types)).not.toBeNull();
    }
  });

  it('N2 mehrere Nachweise als Voreinstellung sind erlaubt', async () => {
    const { error } = await tom.from('games').insert({ title: 'X', size: 5, default_proof_types: ['photo', 'video', 'confirmation'] });
    expect(error).toBeNull();
  });

  it('V5 Enddatum heute oder früher wird abgelehnt, morgen geht', async () => {
    const id = await tomsGame();
    for (const days of [0, -1]) {
      const { error } = await tom.from('games').update({ ends_on: berlinDate(days) }).eq('id', id);
      expect(error, `${days} Tage`).not.toBeNull();
    }
    expect((await tom.from('games').insert({ title: 'Gestern', size: 5, ends_on: berlinDate(-1) })).error).not.toBeNull();
    expect((await tom.from('games').update({ ends_on: berlinDate(1) }).eq('id', id)).error).toBeNull();
  });
});

describe('vor dem Start (erlaubt)', () => {
  it('A4 Tom setzt das Enddatum und entfernt es wieder', async () => {
    const id = await tomsGame();
    expect((await tom.from('games').update({ ends_on: berlinDate(97) }).eq('id', id)).error).toBeNull();
    expect((await gameInDatabase(id))?.ends_on).toBe(berlinDate(97));
    expect((await tom.from('games').update({ ends_on: null }).eq('id', id)).error).toBeNull();
    expect((await gameInDatabase(id))?.ends_on).toBeNull();
  });

  it('A5 Tom ändert Titel, Voreinstellung, beide Schalter, Größe und Freifeld', async () => {
    const id = await tomsGame();
    const change = {
      title: 'Skiurlaub 2027 neu',
      default_proof_types: ['video', 'confirmation'],
      shuffle_per_player: false,
      tasks_visible_before_start: true,
      size: 7,
      free_cell: true,
    };
    expect((await tom.from('games').update(change).eq('id', id)).error).toBeNull();
    expect(await gameInDatabase(id)).toMatchObject(change);
  });

  it('A6 Tom löscht sein Spiel vor dem Start; es ist für alle weg', async () => {
    const id = await tomsGame();
    expect((await tom.from('games').delete().eq('id', id)).error).toBeNull();
    expect(await gameInDatabase(id)).toBeNull();
    const players = await adminClient().from('players').select('*').eq('game_id', id);
    expect(players.data).toEqual([]);
  });

  it('G4 zwei Geräte ändern verschiedene Einstellungen: beide Änderungen bleiben, die letzte gilt', async () => {
    const id = await tomsGame();
    const tomsIpad = await signedInClient((await adminClient().auth.admin.getUserById(tomId)).data.user!.email!);
    await Promise.all([
      tom.from('games').update({ title: 'Vom iPhone' }).eq('id', id),
      tomsIpad.from('games').update({ default_proof_types: ['photo'] }).eq('id', id),
    ]);
    await tomsIpad.from('games').update({ title: 'Vom iPad' }).eq('id', id);
    expect(await gameInDatabase(id)).toMatchObject({ title: 'Vom iPad', default_proof_types: ['photo'] });
  });
});

describe('nach dem Start', () => {
  it('A7 Tom ändert Titel und Enddatum; Anna sieht die Änderung', async () => {
    const id = await tomsGame();
    await startGame(id);
    const change = { title: 'Skiurlaub läuft', ends_on: berlinDate(5) };
    expect((await tom.from('games').update(change).eq('id', id)).error).toBeNull();
    const { data } = await anna.from('games').select('title, ends_on').eq('id', id).single();
    expect(data).toEqual(change);
    expect((await tom.from('games').update({ ends_on: null }).eq('id', id)).error).toBeNull();
  });

  it('V3, N4 Größe, Freifeld, Schalter und Voreinstellung lassen sich nicht mehr ändern', async () => {
    const id = await tomsGame();
    await startGame(id);
    const before = await gameInDatabase(id);
    for (const change of [
      { size: 3 },
      { free_cell: true },
      { shuffle_per_player: false },
      { tasks_visible_before_start: true },
      { default_proof_types: ['photo'] },
      { default_proof_types: ['video', 'confirmation'] },
    ]) {
      const { error } = await tom.from('games').update(change).eq('id', id);
      expect(error, JSON.stringify(change)).not.toBeNull();
    }
    expect(await gameInDatabase(id)).toEqual(before);
  });

  it('V3 Tom kann ein gestartetes Spiel nicht löschen', async () => {
    const id = await tomsGame();
    await startGame(id);
    await tom.from('games').delete().eq('id', id);
    expect(await gameInDatabase(id)).not.toBeNull();
  });

  it('nach dem Ende lassen sich auch Titel und Enddatum nicht mehr ändern', async () => {
    const id = await tomsGame();
    await endGame(id);
    expect((await tom.from('games').update({ title: 'Nachträglich' }).eq('id', id)).error).not.toBeNull();
    expect((await tom.from('games').update({ ends_on: berlinDate(3) }).eq('id', id)).error).not.toBeNull();
    expect((await gameInDatabase(id))?.title).toBe('Skiurlaub 2027');
  });

  it('niemand setzt den Start selbst über die Tabelle (Starten nur über „Spiel starten“, #6)', async () => {
    const id = await tomsGame();
    await tom.from('games').update({ started_at: new Date().toISOString() }).eq('id', id);
    expect((await gameInDatabase(id))?.started_at).toBeNull();
  });
});

describe('Mitspielerin Anna (V1)', () => {
  it('Anna sieht Toms Spiel und seine Einstellungen', async () => {
    const id = await tomsGame();
    const { data } = await anna.from('games').select('title, creator_id').eq('id', id);
    expect(data).toEqual([{ title: 'Skiurlaub 2027', creator_id: tomId }]);
  });

  it('V1, N5 Anna ändert weder Titel noch Einstellungen noch Voreinstellung noch Enddatum', async () => {
    const id = await tomsGame();
    const before = await gameInDatabase(id);
    for (const change of [{ title: 'Annas Spiel' }, { size: 3 }, { default_proof_types: ['photo'] }, { ends_on: berlinDate(4) }]) {
      await anna.from('games').update(change).eq('id', id);
    }
    expect(await gameInDatabase(id)).toEqual(before);
  });

  it('V1 Anna löscht Toms Spiel nicht', async () => {
    const id = await tomsGame();
    await anna.from('games').delete().eq('id', id);
    expect(await gameInDatabase(id)).not.toBeNull();
  });

  it('Anna macht sich nicht zur Erstellerin', async () => {
    const id = await tomsGame();
    await anna.from('games').update({ creator_id: annaId }).eq('id', id);
    await tom.from('games').update({ creator_id: annaId }).eq('id', id);
    expect((await gameInDatabase(id))?.creator_id).toBe(tomId);
  });
});

describe('Fremde Carla (V2)', () => {
  it('V2 Carla sieht Toms Spiel und seine Mitspieler nicht', async () => {
    const id = await tomsGame();
    expect((await carla.from('games').select('*').eq('id', id)).data).toEqual([]);
    expect((await carla.from('players').select('*').eq('game_id', id)).data).toEqual([]);
  });

  it('V2 Carla ändert und löscht Toms Spiel nicht', async () => {
    const id = await tomsGame();
    const before = await gameInDatabase(id);
    await carla.from('games').update({ title: 'Carlas Spiel' }).eq('id', id);
    await carla.from('games').delete().eq('id', id);
    expect(await gameInDatabase(id)).toEqual(before);
  });

  it('V2 Carla tritt nicht selbst bei', async () => {
    const id = await tomsGame();
    const { error } = await carla.from('players').insert({ game_id: id, user_id: carlaId });
    expect(error).not.toBeNull();
  });

  it('ohne Anmeldung sieht niemand Spiele oder Mitspieler', async () => {
    await tomsGame();
    const visitor = anonymousClient();
    expect((await visitor.from('games').select('*')).data ?? []).toEqual([]);
    expect((await visitor.from('players').select('*')).data ?? []).toEqual([]);
  });

  it('Gegenprobe: Carla sieht nur ihre eigenen Spiele', async () => {
    const own = await createGameFor(carlaId, { title: 'Carlas Spiel' });
    await tomsGame();
    const { data } = await carla.from('games').select('id');
    expect(data).toEqual([{ id: own }]);
  });
});

describe('Mitspieler eines Spiels', () => {
  it('Anna sieht, wer in Toms Spiel mitspielt, aber nicht die Mitspieler anderer Spiele', async () => {
    const id = await tomsGame();
    const other = await createGameFor(carlaId);
    const { data } = await anna.from('players').select('user_id').eq('game_id', id).order('user_id');
    expect(data?.map((row) => row.user_id).sort()).toEqual([tomId, annaId].sort());
    expect((await anna.from('players').select('*').eq('game_id', other)).data).toEqual([]);
  });

  it('Anna entfernt weder sich noch andere (Austreten kommt mit #37)', async () => {
    const id = await tomsGame();
    await anna.from('players').delete().eq('game_id', id);
    await tom.from('players').delete().eq('game_id', id);
    const { count } = await adminClient().from('players').select('*', { count: 'exact', head: true }).eq('game_id', id);
    expect(count).toBe(2);
  });
});

// Direkt in der Datenbank statt über die Schnittstelle, weil es um Rechte und Regeln geht, die die Schnittstelle
// gar nicht erst anbietet (unabhängige Prüfung V3, V4).
describe('Rechte und Regeln in der Datenbank selbst', () => {
  async function query<T extends pg.QueryResultRow>(sql: string): Promise<T[]> {
    const client = new pg.Client({ connectionString: localSupabase().DB_URL });
    await client.connect();
    try {
      return (await client.query<T>(sql)).rows;
    } finally {
      await client.end();
    }
  }

  it('angemeldete Personen haben an Spielen und Mitspielern nur die vergebenen Rechte (Prüfung V4)', async () => {
    const rows = await query<{ grantee: string; table_name: string; privileges: string }>(`
      select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges
      from information_schema.role_table_grants
      where table_schema = 'public' and table_name in ('games', 'players') and grantee in ('anon', 'authenticated')
      group by grantee, table_name order by grantee, table_name`);
    expect(rows).toEqual([
      { grantee: 'authenticated', table_name: 'games', privileges: 'DELETE,SELECT' },
      { grantee: 'authenticated', table_name: 'players', privileges: 'SELECT' },
    ]);
  });

  it('Gegenprobe zu V4: Tom legt weiter an, ändert, liest und löscht sein Spiel', async () => {
    const id = randomUUID();
    expect((await tom.from('games').insert({ id, title: 'Probe', size: 3 })).error).toBeNull();
    expect((await tom.from('games').update({ title: 'Probe 2', default_proof_types: ['photo'] }).eq('id', id)).error).toBeNull();
    expect((await tom.from('games').select('title').eq('id', id).single()).data).toEqual({ title: 'Probe 2' });
    expect((await tom.from('players').select('user_id').eq('game_id', id)).data).toEqual([{ user_id: tomId }]);
    expect((await tom.from('games').delete().eq('id', id).select('id')).data).toEqual([{ id }]);
  });

  it('eine verschachtelte Liste ist kein gültiger Nachweis (Prüfung V3)', async () => {
    const rows = await query<{ valid: boolean }>(`select public.proof_types_valid('{{photo},{video}}') as valid`);
    expect(rows).toEqual([{ valid: false }]);
  });
});
