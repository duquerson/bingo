// Rechte an Anzeigenamen und Mail-Adressen über die Datenbank-Schnittstelle (Issue #3, Szenarien S8–S10
// und die Gegenproben). Läuft gegen die lokale Supabase (`npm run db:start`); alle Personen sind erfunden.
import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonymousClient, createAccount, signedInClient, uniqueEmail } from '../support/local-supabase';

let annaId: string;
let annaEmail: string;
let benEmail: string;
let anna: SupabaseClient;
let ben: SupabaseClient;

async function annasNameInDatabase() {
  const { data } = await adminClient().from('profiles').select('display_name').eq('id', annaId).single();
  return data?.display_name;
}

beforeAll(async () => {
  annaEmail = uniqueEmail('anna');
  benEmail = uniqueEmail('ben');
  annaId = await createAccount(annaEmail, 'Anna');
  await createAccount(benEmail, 'Ben');
  anna = await signedInClient(annaEmail);
  ben = await signedInClient(benEmail);
});

describe('eigenes Konto (erlaubt)', () => {
  it('Anna liest ihren eigenen Namen', async () => {
    const { data, error } = await anna.from('profiles').select('display_name').eq('id', annaId);
    expect(error).toBeNull();
    expect(data).toEqual([{ display_name: 'Anna' }]);
  });

  it('Anna ändert ihren eigenen Namen', async () => {
    const { error } = await anna.from('profiles').update({ display_name: 'Anna die Schnelle' }).eq('id', annaId);
    expect(error).toBeNull();
    expect(await annasNameInDatabase()).toBe('Anna die Schnelle');
    await anna.from('profiles').update({ display_name: 'Anna' }).eq('id', annaId);
  });

  it('ein neues Konto legt seinen eigenen Namen an', async () => {
    const email = uniqueEmail('dora');
    const id = await createAccount(email);
    const dora = await signedInClient(email);
    const { error } = await dora.from('profiles').insert({ id, display_name: 'Dora' });
    expect(error).toBeNull();
  });

  it('S9 Gegenprobe: Ben sieht seine eigene Mail-Adresse', async () => {
    const { data } = await ben.auth.getUser();
    expect(data.user?.email).toBe(benEmail);
  });
});

describe('fremdes Konto (verboten)', () => {
  it('S8 Ben kann Annas Namen nicht ändern', async () => {
    await ben.from('profiles').update({ display_name: 'Gehackt' }).eq('id', annaId);
    await ben.from('profiles').upsert({ id: annaId, display_name: 'Gehackt' });
    expect(await annasNameInDatabase()).toBe('Anna');
  });

  it('S8 Ben legt für ein fremdes Konto keinen Namen an und löscht Annas nicht', async () => {
    const email = uniqueEmail('emil');
    const emilId = await createAccount(email);
    const { error } = await ben.from('profiles').insert({ id: emilId, display_name: 'Gehackt' });
    expect(error).not.toBeNull();
    await ben.from('profiles').delete().eq('id', annaId);
    expect(await annasNameInDatabase()).toBe('Anna');
  });

  it('S8 Ben kann Annas Mail-Adresse nicht ändern', async () => {
    const { error } = await ben.schema('auth').from('users').update({ email: 'gehackt@example.org' }).eq('id', annaId);
    expect(error).not.toBeNull();
    const { data } = await adminClient().auth.admin.getUserById(annaId);
    expect(data.user?.email).toBe(annaEmail);
  });

  it('S9 Ben liest weder Annas Namen noch ihre Mail-Adresse', async () => {
    const { data } = await ben.from('profiles').select('*').eq('id', annaId);
    expect(data ?? []).toEqual([]);
    const users = await ben.schema('auth').from('users').select('email');
    expect(users.data).toBeNull();
    expect(JSON.stringify(await ben.from('profiles').select('*'))).not.toContain(annaEmail);
  });

  it('S10 ohne Anmeldung liest niemand Namen oder Konten', async () => {
    const visitor = anonymousClient();
    const profiles = await visitor.from('profiles').select('*');
    expect(profiles.data ?? []).toEqual([]);
    const users = await visitor.schema('auth').from('users').select('*');
    expect(users.data).toBeNull();
  });

  it('S10 ohne Anmeldung legt niemand einen Namen an', async () => {
    const { error } = await anonymousClient().from('profiles').insert({ id: annaId, display_name: 'Gehackt' });
    expect(error).not.toBeNull();
  });
});

describe('Regeln für den Anzeigenamen in der Datenbank', () => {
  it('lehnt einen zu kurzen Namen ab', async () => {
    const { error } = await anna.from('profiles').update({ display_name: 'A' }).eq('id', annaId);
    expect(error).not.toBeNull();
  });

  it('lehnt Leerzeichen am Anfang oder Ende ab', async () => {
    const { error } = await anna.from('profiles').update({ display_name: ' Anna ' }).eq('id', annaId);
    expect(error).not.toBeNull();
  });

  it('erlaubt Emojis und gleiche Namen', async () => {
    const { error } = await ben.from('profiles').update({ display_name: 'Anna ⛷️' }).eq('id', (await ben.auth.getUser()).data.user?.id ?? '');
    expect(error).toBeNull();
  });
});
