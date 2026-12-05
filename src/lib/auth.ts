import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase } from './supabase';

/** Wortlaut der Meldungen (Issue #3, „Beispiel“); `tooSoon` und `failed` sind dazugekommen (Pull Request zu #3). */
export const MESSAGES = {
  wrongCode: 'Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.',
  invalidEmail: 'Bitte gib eine gültige Mail-Adresse ein.',
  offline: 'Keine Verbindung. Versuch es gleich noch einmal.',
  // Supabase verschickt je Adresse höchstens eine Mail pro Minute, auch wenn sie von einem anderen Gerät kam.
  tooSoon: 'Gerade wurde schon ein Code verschickt. Versuch es in einer Minute noch einmal.',
  failed: 'Das hat nicht geklappt. Versuch es gleich noch einmal.',
} as const;

/** Wie lange „Neuen Code schicken“ nach dem letzten Code gesperrt ist (Issue #3, S13). */
export const RESEND_WAIT_MS = 60_000;

/** Eine angefangene Anmeldung: an welche Adresse und wann der letzte Code ging. */
export type PendingSignIn = { email: string; sentAt: number };

const PENDING_KEY = 'bingo.pending-sign-in';

/**
 * Liest die angefangene Anmeldung aus dem Speicher des Geräts. Sie liegt dort, weil das iPhone die App beim
 * Wechsel in die Mail-App manchmal neu lädt; ohne Speicher stünde man dann wieder vor dem Mail-Feld.
 */
export function loadPendingSignIn(): PendingSignIn | null {
  try {
    const stored = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as PendingSignIn | null;
    return stored && typeof stored.email === 'string' && typeof stored.sentAt === 'number' ? stored : null;
  } catch {
    // Speicher gesperrt oder Inhalt kaputt: Dann beginnt die Anmeldung eben von vorn.
    return null;
  }
}

function storePendingSignIn(pending: PendingSignIn | null) {
  try {
    if (pending) localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // Ohne Speicher geht die Anmeldung trotzdem, nur übersteht sie kein Neuladen.
  }
}

/** Vergisst die angefangene Anmeldung, z. B. bei „Andere Mail-Adresse“. */
export function forgetPendingSignIn() {
  storePendingSignIn(null);
}

/** Kurzer technischer Hinweis wie „404“ oder „42501“, damit Sebastian einen Fehler ohne Suche im Protokoll melden kann. */
function technicalDetail(error: unknown): string {
  if (typeof error !== 'object' || error === null) return 'unbekannt';
  const { status, code, name } = error as { status?: unknown; code?: unknown; name?: unknown };
  const parts = [status, code].filter((part) => part !== undefined && part !== null && part !== '');
  return parts.length > 0 ? parts.join(' ') : String(name ?? 'unbekannt');
}

/**
 * Ordnet einen Fehler einer Meldung zu; ohne Netz zählt vor allem, was das Gerät selbst meldet. Auch für Spiele
 * (src/lib/games.ts), damit „Keine Verbindung“ überall gleich erkannt wird.
 */
export function messageFor(error: unknown, fallback: string): string {
  const offline =
    !navigator.onLine ||
    isAuthRetryableFetchError(error) ||
    (error instanceof Error && /fetch|network|load failed/i.test(error.message));
  if (offline) return MESSAGES.offline;
  // Nur bei der allgemeinen Meldung; die übrigen sagen schon, was los ist.
  return fallback === MESSAGES.failed ? `${fallback}\nTechnischer Hinweis: ${technicalDetail(error)}` : fallback;
}

/** Ergebnis einer Aktion: `null` heißt gelungen, sonst der anzuzeigende Satz. */
export type ActionResult = string | null;

/** Schickt eine Mail mit Code und Link (Issue #3, F1); legt das Konto beim ersten Mal an (F3). */
export async function sendCode(email: string): Promise<ActionResult> {
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      // Der Link in der Mail führt zur selben Adresse zurück, auch bei einer Vorschau (docs/betrieb.md, Schritt D8).
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/` },
    });
    if (error) return messageFor(error, error.code === 'over_email_send_rate_limit' ? MESSAGES.tooSoon : MESSAGES.failed);
    storePendingSignIn({ email, sentAt: Date.now() });
    return null;
  } catch (error) {
    return messageFor(error, MESSAGES.failed);
  }
}

function messageForVerify(error: unknown): string {
  // 4xx heißt: Der Server hat den Code geprüft und abgelehnt (falsch, abgelaufen oder schon benutzt).
  const rejected = isAuthApiError(error) && error.status >= 400 && error.status < 500 && error.status !== 429;
  return rejected ? MESSAGES.wrongCode : messageFor(error, MESSAGES.failed);
}

/** Meldet mit dem 6-stelligen Code aus der Mail an; danach meldet `supabase.auth` die neue Anmeldung. */
export async function verifyCode(email: string, code: string): Promise<ActionResult> {
  try {
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) return messageForVerify(error);
    forgetPendingSignIn();
    return null;
  } catch (error) {
    return messageForVerify(error);
  }
}

let linkResult: Promise<ActionResult> | undefined;

/**
 * Meldet über den Link aus der Mail an, falls die Seite mit einem geöffnet wurde (Issue #3, S3), und entfernt ihn
 * aus der Adresse. Läuft je Seitenaufruf nur einmal, denn ein Link gilt nur einmal (S12).
 */
export function consumeSignInLink(): Promise<ActionResult> {
  if (!linkResult) {
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    if (!tokenHash) {
      linkResult = Promise.resolve(null);
    } else {
      window.history.replaceState(null, '', '/');
      linkResult = supabase.auth
        .verifyOtp({ token_hash: tokenHash, type: 'email' })
        .then(({ error }) => {
          if (error) return messageForVerify(error);
          forgetPendingSignIn();
          return null;
        })
        .catch(messageForVerify);
    }
  }
  return linkResult;
}

/** Ergebnis beim Laden des eigenen Namens: `null` heißt, es gibt noch keinen (erstes Anmelden, S17). */
export type DisplayNameResult = { name: string | null; error: ActionResult };

/** Lädt den eigenen Anzeigenamen; fremde liefert die Datenbank ohnehin nicht (Issue #3, S9). */
export async function loadDisplayName(userId: string): Promise<DisplayNameResult> {
  try {
    const { data, error } = await supabase.from('profiles').select('display_name').eq('id', userId).maybeSingle();
    if (error) return { name: null, error: messageFor(error, MESSAGES.failed) };
    return { name: (data?.display_name as string | undefined) ?? null, error: null };
  } catch (error) {
    return { name: null, error: messageFor(error, MESSAGES.failed) };
  }
}

/** Speichert den eigenen Anzeigenamen, beim ersten Mal wie bei einer Änderung (Issue #3, F4, S5). */
export async function saveDisplayName(userId: string, name: string): Promise<ActionResult> {
  try {
    const { error } = await supabase.from('profiles').upsert({ id: userId, display_name: name });
    return error ? messageFor(error, MESSAGES.failed) : null;
  } catch (error) {
    return messageFor(error, MESSAGES.failed);
  }
}

/** Meldet nur dieses Gerät ab (Issue #3, F2, S6); andere Geräte bleiben angemeldet, auch ohne Netz. */
export async function signOutThisDevice(): Promise<void> {
  // Die Anmeldung auf dem Gerät ist auch dann weg, wenn der Server nicht erreichbar ist; mehr ist hier nicht zu tun.
  await supabase.auth.signOut({ scope: 'local' });
}
