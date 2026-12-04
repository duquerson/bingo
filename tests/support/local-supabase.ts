// Zugang zur lokalen Supabase für Tests (Issue #3). Die Schlüssel kommen bei jedem Lauf frisch aus
// `supabase status`, damit kein Schlüssel im Repo steht und die Tests nie eine echte Datenbank treffen.
import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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
