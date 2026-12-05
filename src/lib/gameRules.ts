// Regeln eines Spiels, die ohne Datenbank gelten (Issue #32). Was die Datenbank zusätzlich selbst prüft, steht in
// supabase/migrations/20261205120000_games.sql.

/** Wählbare Brettgrößen (BRT-01). */
export const BOARD_SIZES = [3, 4, 5, 6, 7] as const;

/** Nachweis eines Felds (BRT-04); hier nur die Voreinstellung für neue Felder, als Liste (Nachtrag vom 05.12.2026). */
export type ProofType = 'none' | 'photo' | 'video' | 'confirmation';

/** Anzeige der Nachweise, in der Reihenfolge der Häkchen (Issue #32, Nachtrag vom 05.12.2026). */
export const PROOF_TYPE_LABELS: Record<ProofType, string> = {
  none: 'Keiner',
  photo: 'Foto',
  video: 'Video',
  confirmation: 'Bestätigung',
};

/** Was der Ersteller an einem Spiel einstellt; `endsOn` als `JJJJ-MM-TT`. */
export type GameSettings = {
  title: string;
  size: number;
  freeCell: boolean;
  shufflePerPlayer: boolean;
  tasksVisibleBeforeStart: boolean;
  /** „Keiner“ allein oder eins bis drei aus Foto, Video, Bestätigung; einer davon genügt (BRT-04). */
  defaultProofTypes: ProofType[];
  endsOn: string | null;
};

/** Ein Spiel, wie die App es aus der Datenbank liest. */
export type Game = GameSettings & { id: string; creatorId: string; startedAt: string | null; createdAt: string };

/** Zustand eines Spiels. */
export type GameStatus = 'preparation' | 'running' | 'ended';

/** Voreinstellungen für ein neues Spiel (Akzeptanzkriterien); 5×5 ist die übliche Bingo-Größe. */
export const NEW_GAME: GameSettings = {
  title: '',
  size: 5,
  freeCell: false,
  shufflePerPlayer: true,
  tasksVisibleBeforeStart: false,
  defaultProofTypes: ['none'],
  endsOn: null,
};

/** Wortlaut der Meldungen (Issue #32, „Beispiel“). */
export const GAME_MESSAGES = {
  titleMissing: 'Bitte gib einen Titel ein.',
  titleTooLong: 'Der Titel darf höchstens 60 Zeichen haben.',
  endDateNotFuture: 'Das Enddatum muss in der Zukunft liegen.',
} as const;

const TITLE_MAX = 60;

/** Ergebnis der Prüfung eines Titels; bei Erfolg ohne Leerzeichen am Rand. */
export type TitleCheck = { ok: true; title: string } | { ok: false; message: string };

/** Prüft einen Titel: Pflicht, höchstens 60 Zeichen; ein Emoji zählt als ein Zeichen (wie beim Anzeigenamen). */
export function checkTitle(input: string): TitleCheck {
  const title = input.trim();
  if (title === '') return { ok: false, message: GAME_MESSAGES.titleMissing };
  const length = [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(title)].length;
  return length > TITLE_MAX ? { ok: false, message: GAME_MESSAGES.titleTooLong } : { ok: true, title };
}

/** Ein Freifeld gibt es nur bei ungerader Größe, weil nur dann ein Feld genau in der Mitte liegt (BRT-02). */
export function canHaveFreeCell(size: number): boolean {
  return size % 2 === 1;
}

/** Neue Größe; bei gerader Größe geht das Freifeld aus (Szenario G1). */
export function withSize(settings: GameSettings, size: number): GameSettings {
  return { ...settings, size, freeCell: settings.freeCell && canHaveFreeCell(size) };
}

/** Wie viele Aufgaben das Brett braucht; das Freifeld braucht keine (Szenario A3). */
export function tasksNeeded(size: number, freeCell: boolean): number {
  return size * size - (freeCell ? 1 : 0);
}

/** Heutiges Datum nach deutscher Zeit als `JJJJ-MM-TT`; danach richten sich Enddatum und Spielende. */
export function berlinToday(now: Date): string {
  // Das kanadische Format ist genau JJJJ-MM-TT.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(now);
}

/** Morgen nach deutscher Zeit: der früheste erlaubte Tag für das Enddatum, als `JJJJ-MM-TT`. */
export function firstAllowedEndDate(now: Date): string {
  const date = new Date(`${berlinToday(now)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Das Enddatum muss nach heute liegen (Szenario V5). */
export function isEndDateValid(endsOn: string, now: Date): boolean {
  return endsOn > berlinToday(now);
}

/**
 * Zustand: in Vorbereitung bis zum Start, danach läuft es bis 23:59 Uhr deutscher Zeit am Enddatum (Szenario G2).
 * Ein Spiel, das nie gestartet wurde, bleibt in Vorbereitung, auch wenn sein Enddatum vorbei ist.
 */
export function gameStatus(game: Pick<Game, 'startedAt' | 'endsOn'>, now: Date): GameStatus {
  if (game.startedAt === null) return 'preparation';
  return game.endsOn !== null && game.endsOn < berlinToday(now) ? 'ended' : 'running';
}

/** Zustand in Worten, z. B. „Läuft bis 12.03.“ (Issue #32, „Beispiel“). */
export function statusLabel(game: Pick<Game, 'startedAt' | 'endsOn'>, now: Date): string {
  const status = gameStatus(game, now);
  if (status === 'preparation') return 'In Vorbereitung';
  if (status === 'ended') return 'Beendet';
  if (game.endsOn === null) return 'Läuft';
  const [, month, day] = game.endsOn.split('-');
  return `Läuft bis ${day}.${month}.`;
}

/** Zeile unter dem Titel in „Meine Spiele“, z. B. „In Vorbereitung · 5×5 · Du leitest“. */
export function summaryLine(game: Game, userId: string, now: Date): string {
  const parts = [statusLabel(game, now), `${game.size}×${game.size}`];
  if (game.creatorId === userId) parts.push('Du leitest');
  return parts.join(' · ');
}

const STATUS_ORDER: Record<GameStatus, number> = { running: 0, preparation: 1, ended: 2 };

/** Reihenfolge in „Meine Spiele“: laufende, dann in Vorbereitung, dann beendete, darin die neuesten zuerst (A8). */
export function sortGames(games: Game[], now: Date): Game[] {
  return [...games].sort(
    (a, b) =>
      STATUS_ORDER[gameStatus(a, now)] - STATUS_ORDER[gameStatus(b, now)] || b.createdAt.localeCompare(a.createdAt),
  );
}

/**
 * Was die angemeldete Person ändern darf: nur der Ersteller; vor dem Start alles, danach nur Titel und Enddatum,
 * solange das Spiel läuft (BRT-05 mit dem Satz aus #32). Die Datenbank prüft dasselbe noch einmal selbst.
 */
export function editableParts(
  game: Pick<Game, 'startedAt' | 'endsOn' | 'creatorId'>,
  userId: string,
  now: Date,
): { settings: boolean; titleAndEndDate: boolean; delete: boolean } {
  const status = gameStatus(game, now);
  const creator = game.creatorId === userId;
  return {
    settings: creator && status === 'preparation',
    titleAndEndDate: creator && status !== 'ended',
    delete: creator && status === 'preparation',
  };
}

const PROOF_ORDER: ProofType[] = ['none', 'photo', 'video', 'confirmation'];

/**
 * Ein Häkchen der Voreinstellung setzen oder wegnehmen (Szenarien N2, N3, N7): „Keiner“ nimmt die anderen weg und
 * umgekehrt; ist keins mehr übrig, gilt wieder „Keiner“. Die Reihenfolge ist immer die der Häkchen.
 */
export function toggleProofType(current: ProofType[], type: ProofType, checked: boolean): ProofType[] {
  if (type === 'none') return ['none'];
  const others = current.filter((entry) => entry !== 'none' && entry !== type);
  const next = checked ? [...others, type] : others;
  return next.length === 0 ? ['none'] : PROOF_ORDER.filter((entry) => next.includes(entry));
}
