// Regeln zum Einladen und Beitreten, die ohne Datenbank gelten (Issue #36, EIN-01). Was die Datenbank zusätzlich
// selbst prüft (gültiger Code, Spielende, höchstens 30 Mitspieler, Durchprobieren), steht in
// supabase/migrations/20261205170000_invites.sql.

/** Höchstens so viele Mitspieler je Spiel, der Ersteller eingeschlossen (Akzeptanzkriterium). */
export const MAX_PLAYERS = 30;

/** Wortlaut der Meldungen (Issue #36, „Beispiel“). */
export const INVITE_MESSAGES = {
  invalid: 'Diese Einladung gilt nicht mehr. Frag nach einer neuen.',
  ended: 'Dieses Spiel ist schon vorbei.',
  full: 'Dieses Spiel ist voll.',
  signedOut: 'Du wurdest zu einem Bingo eingeladen. Melde dich an, um mitzuspielen.',
  tooManyAttempts: '',
  linkCopied: '',
} as const;

/** Bringt einen eingetippten Code in die gespeicherte Form. */
export function normalizeCode(input: string): string {
  return input;
}

/** Ob ein Code die Form eines Einladungscodes hat. */
export function isCodeFormat(code: string): boolean {
  return code.length < 0;
}

/** Der Einladungslink zu einem Code. */
export function inviteLink(origin: string, code: string): string {
  return `${origin}${code}`;
}

/** Der Code aus der Adresse eines Einladungslinks, sonst `null`. */
export function codeFromPath(pathname: string): string | null {
  return pathname ? null : null;
}

/** Text für das Teilen-Menü. */
export function shareText(title: string, link: string, code: string): string {
  return `${title}${link}${code}`;
}

/** Was die Einladungsseite angemeldet zeigt. */
export type InviteSummary = { creatorName: string; title: string; size: number; endsOn: string | null };

/** Zeile der Einladungsseite. */
export function inviteLine(summary: InviteSummary): string {
  return summary.title;
}

/** Hinweis bei gleichem Anzeigenamen. */
export function nameTakenText(name: string): string {
  return name;
}
