// Regeln zum Einladen und Beitreten, die ohne Datenbank gelten (Issue #36, EIN-01). Was die Datenbank zusätzlich
// selbst prüft (gültiger Code, Spielende, höchstens 30 Mitspieler, Durchprobieren), steht in
// supabase/migrations/20261205170000_invites.sql.

/**
 * Wortlaut der Meldungen (Issue #36, „Beispiel“); `tooManyAttempts` und `linkCopied` sind im Pull Request dazugekommen,
 * `removed` mit Issue #37.
 */
export const INVITE_MESSAGES = {
  invalid: 'Diese Einladung gilt nicht mehr. Frag nach einer neuen.',
  ended: 'Dieses Spiel ist schon vorbei.',
  full: 'Dieses Spiel ist voll.',
  signedOut: 'Du wurdest zu einem Bingo eingeladen. Melde dich an, um mitzuspielen.',
  // Nach 10 falschen Codes in 15 Minuten (Sperre gegen Durchprobieren, siehe Migration).
  tooManyAttempts: 'Zu viele falsche Codes. Versuch es in 15 Minuten noch einmal.',
  linkCopied: 'Link kopiert.',
  // Für Entfernte, solange der Ersteller sie nicht wieder zulässt (Issue #37, V7).
  removed: 'Du wurdest aus diesem Spiel entfernt.',
} as const;

/** Zeichen eines Codes: Großbuchstaben und Ziffern ohne 0/O und 1/I. */
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

/** Bringt einen eingetippten Code in die gespeicherte Form: Großbuchstaben, ohne Leerzeichen (E4). */
export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** Ob ein Code die Form eines Einladungscodes hat; ob es ihn gibt, weiß nur die Datenbank. */
export function isCodeFormat(code: string): boolean {
  return CODE_PATTERN.test(code);
}

const INVITE_PATH = /^\/einladung\/([^/]+)\/?$/;

/** Der Einladungslink zu einem Code; `origin` ist die Adresse der App, bei einer Vorschau deren eigene. */
export function inviteLink(origin: string, code: string): string {
  return `${origin}/einladung/${code}`;
}

/** Der Code aus der Adresse eines Einladungslinks (Groß-/Kleinschreibung egal), sonst `null`; ob er gilt, prüft die Seite. */
export function codeFromPath(pathname: string): string | null {
  const raw = INVITE_PATH.exec(pathname)?.[1];
  if (!raw) return null;
  try {
    return normalizeCode(decodeURIComponent(raw));
  } catch {
    // Kaputter Link (z. B. abgeschnitten): unverändert weiter, die Einladungsseite meldet ihn als ungültig (Prüfung,
    // Befund 1). Sonst bliebe die App weiß, auch nach dem Neuladen.
    return normalizeCode(raw);
  }
}

/** Text für das Teilen-Menü, z. B. „Tritt meinem Bingo ‚Skiurlaub 2027‘ bei: <Link> – in der App: Code K7M3PX“ (E1). */
export function shareText(title: string, link: string, code: string): string {
  return `Tritt meinem Bingo ‚${title}‘ bei: ${link} – in der App: Code ${code}`;
}

/** Was die Einladungsseite angemeldet zeigt; `endsOn` als `JJJJ-MM-TT`. */
export type InviteSummary = { creatorName: string; title: string; size: number; endsOn: string | null };

/** Zeile der Einladungsseite, z. B. „Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5 · bis 12.03.“; ohne Enddatum ohne „bis …“. */
export function inviteLine({ creatorName, title, size, endsOn }: InviteSummary): string {
  const parts = [`${creatorName} lädt dich zu ‚${title}‘ ein`, `${size}×${size}`];
  if (endsOn !== null) {
    const [, month, day] = endsOn.split('-');
    parts.push(`bis ${day}.${month}.`);
  }
  return parts.join(' · ');
}

/** Hinweis bei gleichem Anzeigenamen im selben Spiel (E6). */
export function nameTakenText(name: string): string {
  return `In diesem Spiel heißt schon jemand ${name}. Möchtest du deinen Namen ändern?`;
}
