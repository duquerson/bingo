// Jede Tabelle braucht eingeschaltete Zugriffsregeln (Row Level Security), CONTRIBUTING.md, Abschnitt 4.
// Läuft gegen die lokale Supabase (`npm run db:start`).
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Bekannte Standardadresse der lokalen Supabase; kein Geheimnis, sie gilt nur auf dem eigenen Rechner.
const LOCAL_DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

// Über die Datenbank-Schnittstelle der App erreichbar ist das Schema `public` (supabase/config.jsonc, api.schemas).
const TABLES_WITHOUT_RLS = `
  select c.relname as table_name
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity
  order by c.relname`;

const client = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL ?? LOCAL_DB_URL });

async function tablesWithoutRls() {
  const result = await client.query<{ table_name: string }>(TABLES_WITHOUT_RLS);
  return result.rows.map((row) => row.table_name);
}

beforeAll(async () => {
  await client.connect();
});

afterAll(async () => {
  await client.end();
});

describe('Zugriffsregeln (Row Level Security)', () => {
  it('meldet eine Tabelle ohne Zugriffsregeln', async () => {
    // Gegenprobe, dass die Prüfung anschlägt: Tabelle nur innerhalb einer Transaktion, danach zurückgerollt.
    await client.query('begin');
    try {
      await client.query('create table public.rls_probe_without_rules (id int)');
      expect(await tablesWithoutRls()).toContain('rls_probe_without_rules');
      await client.query('alter table public.rls_probe_without_rules enable row level security');
      expect(await tablesWithoutRls()).not.toContain('rls_probe_without_rules');
    } finally {
      await client.query('rollback');
    }
  });

  it('jede Tabelle hat eingeschaltete Zugriffsregeln', async () => {
    expect(await tablesWithoutRls()).toEqual([]);
  });
});
