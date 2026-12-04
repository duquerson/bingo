// Die Adresse der Datenbank muss beim Bauen stimmen (Issue #3, Fund aus der Vorschau vom 04.12.2026): Mit
// „…supabase.co/rest/v1“ statt „…supabase.co“ lief jede Anmeldung ins Leere, ohne dass ein Lauf rot wurde.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSupabaseUrl } from '../../src/lib/supabaseUrl';

describe('Adresse der Datenbank beim Bauen', () => {
  it('nimmt die Grundadresse eines Supabase-Projekts und die lokale Supabase an', () => {
    expect(checkSupabaseUrl('https://abcdefghijklmnop.supabase.co')).toBeNull();
    expect(checkSupabaseUrl('http://127.0.0.1:54321')).toBeNull();
  });

  it('lehnt Adressen mit Pfad, Schrägstrich am Ende oder ohne Wert verständlich ab', () => {
    for (const url of ['https://abcdefghijklmnop.supabase.co/rest/v1', 'https://abcdefghijklmnop.supabase.co/', '', undefined]) {
      expect(checkSupabaseUrl(url), String(url)).toMatch(/VITE_SUPABASE_URL/);
    }
  });

  it('wird beim Bauen angewendet, damit Vorschau und Veröffentlichen mit falscher Adresse scheitern', () => {
    const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    expect(config).toContain('checkSupabaseUrl(');
  });
});
