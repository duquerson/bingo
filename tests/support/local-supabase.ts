// Zugang zur lokalen Supabase für Tests (Issue #3). Die Schlüssel kommen bei jedem Lauf frisch aus
// `supabase status`, damit kein Schlüssel im Repo steht und die Tests nie eine echte Datenbank treffen.
import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';

type LocalStatus = {
  API_URL: string;
  DB_URL: string;
  PUBLISHABLE_KEY: string;
  SECRET_KEY: string;
  MAILPIT_URL: string;
};

let cached: LocalStatus | undefined;

/** Adressen und Schlüssel der lokal laufenden Supabase (`npm run db:start`). */
export function localSupabase(): LocalStatus {
  if (!cached) {
    const output = execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const status = JSON.parse(output.slice(output.indexOf('{'))) as LocalStatus;
    if (!status.API_URL.startsWith('http://127.0.0.1:')) {
      throw new Error(`Tests laufen nur gegen die lokale Supabase, nicht gegen ${status.API_URL}`);
    }
    cached = status;
  }
  return cached;
}

const noStorage = { auth: { persistSession: false, autoRefreshToken: false } };

/** Ein Zugang wie der der App, ohne Anmeldung. */
export function anonymousClient(): SupabaseClient {
  return createClient(localSupabase().API_URL, localSupabase().PUBLISHABLE_KEY, noStorage);
}

/** Verwaltungszugang, der alle Zugriffsregeln umgeht; nur zum Vorbereiten von Testdaten. */
export function adminClient(): SupabaseClient {
  return createClient(localSupabase().API_URL, localSupabase().SECRET_KEY, noStorage);
}

/** Erfundene, eindeutige Mail-Adresse, damit sich Tests nicht in die Quere kommen. */
export function uniqueEmail(name: string): string {
  return `${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.org`;
}

/** Legt ein Konto an, optional mit Anzeigenamen, und gibt seine Kennung zurück. */
export async function createAccount(email: string, displayName?: string): Promise<string> {
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  if (displayName !== undefined) {
    const { error: profileError } = await admin.from('profiles').insert({ id: data.user.id, display_name: displayName });
    if (profileError) throw profileError;
  }
  return data.user.id;
}

/** Meldet ein bestehendes Konto über die Datenbank-Schnittstelle an, wie es die App mit dem Code tut. */
export async function signedInClient(email: string): Promise<SupabaseClient> {
  const { data, error } = await adminClient().auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  const client = anonymousClient();
  const { error: verifyError } = await client.auth.verifyOtp({ email, token: data.properties.email_otp, type: 'email' });
  if (verifyError) throw verifyError;
  return client;
}

type MailSummary = { ID: string; Subject: string; Created: string };
type MailDetail = { Subject: string; HTML: string; Text: string };

/** Alle Mails im lokalen Test-Postfach an diese Adresse, die neueste zuerst. */
export async function mailsTo(email: string): Promise<MailSummary[]> {
  const query = encodeURIComponent(`to:"${email}"`);
  const response = await fetch(`${localSupabase().MAILPIT_URL}/api/v1/search?query=${query}`);
  const body = (await response.json()) as { messages: MailSummary[] };
  return body.messages;
}

/** Wartet auf die neueste Mail an diese Adresse und liefert Betreff, Text, Code und Link. */
export async function latestMail(email: string, atLeast = 1) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const mails = await mailsTo(email);
    if (mails.length >= atLeast && mails[0]) {
      const response = await fetch(`${localSupabase().MAILPIT_URL}/api/v1/message/${mails[0].ID}`);
      const mail = (await response.json()) as MailDetail;
      const code = /\b(\d{6})\b/.exec(mail.Text)?.[1];
      const link = /href="([^"]+)"/.exec(mail.HTML)?.[1]?.replaceAll('&amp;', '&');
      if (!code || !link) throw new Error(`Mail ohne Code oder Link: ${mail.Subject}`);
      return { subject: mail.Subject, text: mail.Text, code, link };
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Keine Mail an ${email} angekommen`);
}

// --- Spiele (Issue #32). Beenden (#7) gibt es noch nicht; die Tests setzen Start und Ende direkt in der Datenbank,
// damit sie auch Spiele mit halb gefülltem Brett starten können, was `start_game` (#6) zu Recht ablehnt.

/** Datum nach deutscher Zeit als `JJJJ-MM-TT`, `days` Tage von heute aus. */
export function berlinDate(days = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Startet ein Spiel ohne die Prüfungen von „Spiel starten“ (#6). Die Bretter verteilt die Datenbank dabei selbst, wie
 * beim echten Start; ohne eigene Anordnung bleibt jede Aufgabe auf ihrem Feld.
 */
export async function startGame(gameId: string): Promise<void> {
  const { error } = await adminClient().from('games').update({ started_at: new Date().toISOString() }).eq('id', gameId);
  if (error) throw error;
}

/**
 * Beendet ein Spiel über ein Enddatum von gestern. Ein Enddatum in der Vergangenheit lehnt die Datenbank zu Recht ab;
 * deshalb hier direkt über Postgres mit abgeschalteten Prüfungen (nur lokal).
 */
export async function endGame(gameId: string): Promise<void> {
  const client = new pg.Client({ connectionString: localSupabase().DB_URL });
  await client.connect();
  try {
    await client.query('begin');
    await client.query('set local session_replication_role = replica');
    await client.query('update public.games set started_at = coalesce(started_at, now()), ends_on = $2 where id = $1', [
      gameId,
      berlinDate(-1),
    ]);
    await client.query('commit');
  } finally {
    await client.end();
  }
}

/** Nimmt jemanden direkt als Mitspieler auf, ohne den Weg über Einladung und „Beitreten“ (#36). */
export async function addPlayer(gameId: string, userId: string): Promise<void> {
  const { error } = await adminClient().from('players').insert({ game_id: gameId, user_id: userId });
  if (error) throw error;
}

/** Legt als Verwaltung ein Spiel für `creatorId` an, als hätte er es in der App angelegt. */
export async function createGameFor(creatorId: string, fields: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await adminClient()
    .from('games')
    .insert({ creator_id: creatorId, title: 'Skiurlaub 2027', size: 5, ...fields })
    .select('id')
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

// --- Aufgaben (Issue #33).

/** Eine Aufgabe, wie sie in der Datenbank steht; ohne Feld (`row_index` leer) „Nicht mehr auf dem Brett“. */
export type TaskRow = {
  row_index: number | null;
  column_index: number | null;
  text: string;
  keyword?: string | null;
  proof_types?: string[];
};

/** Trägt als Verwaltung Aufgaben in ein Spiel ein, als hätte der Ersteller sie in der App eingetragen. */
export async function addTasks(gameId: string, tasks: TaskRow[]): Promise<void> {
  const rows = tasks.map((task) => ({ proof_types: ['none'], ...task, game_id: gameId }));
  const { error } = await adminClient().from('tasks').insert(rows);
  if (error) throw error;
}

/** Ein ganzes Brett der Größe `size`, Feld für Feld „Aufgabe 1“, „Aufgabe 2“ …, ohne das Freifeld. */
export function fullBoard(size: number, { freeCell = false, keyword = true } = {}): TaskRow[] {
  const tasks: TaskRow[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const middle = Math.floor(size / 2);
      if (freeCell && row === middle && column === middle) continue;
      const number = row * size + column + 1;
      tasks.push({ row_index: row, column_index: column, text: `Aufgabe ${number}`, keyword: keyword ? `Wort ${number}` : null });
    }
  }
  return tasks;
}
