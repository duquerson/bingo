// Gerüst für die Regeln eines Spiels (Issue #32); die Umsetzung folgt nach den Tests.

/** Wählbare Brettgrößen (BRT-01). */
export const BOARD_SIZES = [3, 4, 5, 6, 7] as const;

/** Nachweis eines Felds (BRT-04); hier nur die Voreinstellung für neue Felder. */
export type ProofType = 'none' | 'photo' | 'video' | 'confirmation';

/** Was der Ersteller an einem Spiel einstellt. */
export type GameSettings = {
  title: string;
  size: number;
  freeCell: boolean;
  shufflePerPlayer: boolean;
  tasksVisibleBeforeStart: boolean;
  defaultProofType: ProofType;
  endsOn: string | null;
};

/** Ein Spiel, wie die App es aus der Datenbank liest. */
export type Game = GameSettings & { id: string; creatorId: string; startedAt: string | null; createdAt: string };

/** Zustand eines Spiels. */
export type GameStatus = 'preparation' | 'running' | 'ended';

/** Ergebnis der Prüfung eines Titels. */
export type TitleCheck = { ok: true; title: string } | { ok: false; message: string };

const notYet = (): never => {
  throw new Error('noch nicht umgesetzt');
};

export const checkTitle: (input: string) => TitleCheck = notYet;
export const canHaveFreeCell: (size: number) => boolean = notYet;
export const withSize: (settings: GameSettings, size: number) => GameSettings = notYet;
export const tasksNeeded: (size: number, freeCell: boolean) => number = notYet;
export const berlinToday: (now: Date) => string = notYet;
export const isEndDateValid: (endsOn: string, now: Date) => boolean = notYet;
export const gameStatus: (game: Pick<Game, 'startedAt' | 'endsOn'>, now: Date) => GameStatus = notYet;
export const statusLabel: (game: Pick<Game, 'startedAt' | 'endsOn'>, now: Date) => string = notYet;
export const summaryLine: (game: Game, userId: string, now: Date) => string = notYet;
export const sortGames: (games: Game[], now: Date) => Game[] = notYet;
export const editableParts: (
  game: Pick<Game, 'startedAt' | 'endsOn' | 'creatorId'>,
  userId: string,
  now: Date,
) => { settings: boolean; titleAndEndDate: boolean; delete: boolean } = notYet;
