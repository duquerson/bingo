import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Task } from '../lib/boardRules';
import { loadBoard } from '../lib/boards';
import { deleteGame, loadGame, updateGame } from '../lib/games';
import {
  GAME_MESSAGES,
  checkTitle,
  editableParts,
  firstAllowedEndDate,
  gameStatus,
  isEndDateValid,
  type Game,
  type GameSettings,
} from '../lib/gameRules';
import { loadInviteCode } from '../lib/invites';
import { loadPlayers, type ListedPlayer } from '../lib/players';
import type { BoardCell } from '../lib/playRules';
import { loadTasks } from '../lib/tasks';
import { BoardSection } from './BoardSection';
import { GameSettingsFields, type FieldMessage } from './GameSettingsFields';
import { InviteCard } from './InviteCard';
import { Eyebrow, WorkScreen } from './Layout';
import { OtherBoardScreen } from './PlaySection';
import { PlayersSection } from './PlayersSection';

type Props = { gameId: string; userId: string; onBack: () => void; onDeleted: () => void };

/** Das Feld, unter dem eine Meldung zu dieser Änderung steht. */
function fieldOf(change: Partial<GameSettings>): NonNullable<FieldMessage>['field'] {
  if ('title' in change) return 'title';
  if ('endsOn' in change) return 'endsOn';
  return 'settings';
}

/** Prüft eine Änderung vor dem Speichern; liefert die Meldung oder die bereinigte Änderung. */
function validate(change: Partial<GameSettings>): { message: string } | { valid: Partial<GameSettings> } {
  if (change.title !== undefined) {
    const title = checkTitle(change.title);
    return title.ok ? { valid: { title: title.title } } : { message: title.message };
  }
  if (change.endsOn && !isEndDateValid(change.endsOn, new Date())) return { message: GAME_MESSAGES.endDateNotFuture };
  return { valid: change };
}

/**
 * Speichert jede Änderung sofort und nacheinander, damit die zuletzt getippte gilt (Szenario G4). Scheitert das
 * Speichern, bleibt Eingetipptes (Titel, Enddatum) stehen, Schalter und Auswahl springen auf den zuletzt
 * gespeicherten Stand zurück, damit nichts gespeichert aussieht, was es nicht ist.
 */
function useAutoSave(game: Game, onSaved: (game: Game) => void) {
  const [draft, setDraft] = useState<GameSettings>(game);
  const [message, setMessage] = useState<FieldMessage>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Der zuletzt gespeicherte Stand; `game` aus dem Zeichnen beim Antippen kann älter sein, wenn ein früheres
  // Speichern noch unterwegs war (unabhängige Prüfung V2).
  const saved = useRef(game);

  /** Speichert eine Änderung; das Ergebnis sagt, ob sie geprüft und gespeichert ist. */
  function save(change: Partial<GameSettings>): Promise<boolean> {
    const field = fieldOf(change);
    const checked = validate(change);
    if ('message' in checked) {
      setMessage({ field, text: checked.message });
      return Promise.resolve(false);
    }
    const result = queue.current.then(async () => {
      const { game: stored, error } = await updateGame(game.id, checked.valid);
      if (stored) {
        saved.current = stored;
        onSaved(stored);
        setMessage((current) => (current?.field === field ? null : current));
        return true;
      }
      setMessage({ field, text: error ?? '' });
      if (field === 'settings') setDraft((current) => ({ ...current, ...pick(saved.current, change) }));
      return false;
    });
    queue.current = result;
    return result;
  }

  function change(next: Partial<GameSettings>) {
    setDraft((current) => ({ ...current, ...next }));
    void save(next);
  }

  function titleDone() {
    if (draft.title !== saved.current.title) void save({ title: draft.title });
  }

  /**
   * Wartet, bis alles gespeichert ist, und speichert Titel und Enddatum noch einmal, falls sie vom gespeicherten
   * Stand abweichen: etwa nach einem Funkloch oder wenn das Titelfeld beim Antippen von „Zurück“ nicht verlassen
   * wurde (Prüfung B1, V1). Ein abgelehnter Schalter ist schon zurückgesprungen und hält nichts auf.
   */
  async function saveTyped(): Promise<boolean> {
    await queue.current;
    const results = [
      draft.title !== saved.current.title ? save({ title: draft.title }) : true,
      draft.endsOn !== saved.current.endsOn ? save({ endsOn: draft.endsOn }) : true,
    ];
    return (await Promise.all(results)).every(Boolean);
  }

  return { draft, setDraft, message, setMessage, change, titleDone, saveTyped };
}

/** Die gespeicherten Werte genau der Felder, die eine Änderung betrifft. */
function pick(game: Game, change: Partial<GameSettings>): Partial<GameSettings> {
  return Object.fromEntries(Object.keys(change).map((key) => [key, game[key as keyof GameSettings]]));
}

/** Was die Spielseite zusammen mit dem Spiel lädt; das eigene Brett gibt es erst nach dem Start (#6). */
type Loaded = { tasks: Task[]; cells: BoardCell[]; inviteCode: string | null; players: ListedPlayer[] };

type SectionsProps = {
  game: Game;
  loaded: Loaded;
  userId: string;
  /** Größe und Freifeld, wie gerade eingestellt, auch wenn noch nicht gespeichert. */
  draft: GameSettings;
  ended: boolean;
  onInviteRenewed: (code: string) => void;
  onLeft: () => void;
  onStarted: () => void;
  onShowBoard: (player: ListedPlayer) => void;
};

/** Einladen (nur Ersteller), Brett und Mitspieler eines Spiels, über den Einstellungen. */
function GameSections({
  game,
  loaded,
  userId,
  draft,
  ended,
  onInviteRenewed,
  onLeft,
  onStarted,
  onShowBoard,
}: SectionsProps) {
  return (
    <>
      {/* Einladen nur der Ersteller und nur, solange man noch beitreten kann (Issue #36). */}
      {loaded.inviteCode && !ended && (
        <InviteCard gameId={game.id} code={loaded.inviteCode} title={game.title} onRenewed={onInviteRenewed} />
      )}
      <BoardSection
        game={game}
        initial={{ tasks: loaded.tasks, cells: loaded.cells }}
        userId={userId}
        size={draft.size}
        freeCell={draft.freeCell}
        onStarted={onStarted}
      />
      <PlayersSection
        gameId={game.id}
        initialPlayers={loaded.players}
        userId={userId}
        creatorId={game.creatorId}
        ended={ended}
        onLeft={onLeft}
        // Bretter der anderen gibt es erst nach dem Start (S7).
        onShowBoard={game.startedAt !== null ? onShowBoard : null}
      />
    </>
  );
}

type CardProps = Omit<Props, 'gameId'> & {
  game: Game;
  loaded: Loaded;
  onSaved: (game: Game) => void;
  onInviteRenewed: (code: string) => void;
  onStarted: () => void;
};

/**
 * Brett, Mitspieler und Einstellungen eines geladenen Spiels; nur der Ersteller ändert, Mitspieler sehen die
 * Einstellungen gesperrt (Szenario V1) und das Brett nur lesend (#33).
 */
function GameSettingsCard(props: CardProps & { onShowBoard: (player: ListedPlayer) => void }) {
  const { game, loaded, userId, onSaved, onInviteRenewed, onStarted, onShowBoard, onBack, onDeleted } = props;
  const now = new Date();
  const editable = editableParts(game, userId, now);
  const ended = gameStatus(game, now) === 'ended';
  const { draft, setDraft, message, setMessage, change, titleDone, saveTyped } = useAutoSave(game, onSaved);

  async function back() {
    // Scheitert das Speichern von Titel oder Enddatum, bleibt die Seite mit der Meldung und dem Eingetippten stehen.
    if (await saveTyped()) onBack();
  }

  async function remove() {
    if (!window.confirm(`Spiel ‚${game.title}‘ wirklich löschen?`)) return;
    const error = await deleteGame(game.id);
    if (error) setMessage({ field: 'settings', text: error });
    else onDeleted();
  }

  return (
    <WorkScreen>
      <button type="button" className="back" onClick={() => void back()}>
        Zurück
      </button>
      <h1>{game.title}</h1>
      <GameSections
        game={game}
        loaded={loaded}
        userId={userId}
        draft={draft}
        ended={ended}
        onInviteRenewed={onInviteRenewed}
        onLeft={onDeleted}
        onStarted={onStarted}
        onShowBoard={onShowBoard}
      />
      <Eyebrow>Einstellungen</Eyebrow>
      <form
        className="card"
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          titleDone();
        }}
      >
        <GameSettingsFields
          settings={draft}
          editable={editable}
          message={message}
          onChange={change}
          onTitleInput={(title) => setDraft((current) => ({ ...current, title }))}
          onTitleDone={titleDone}
          minEndDate={firstAllowedEndDate(now)}
          showBoardPreview={false}
        />
      </form>
      {editable.delete && (
        <button type="button" className="danger" onClick={() => void remove()}>
          Spiel löschen
        </button>
      )}
    </WorkScreen>
  );
}

/** Die Spielseite und, darüber, „Brett von Ben“ (S7); die Spielseite bleibt darunter erhalten, samt Brett und Eingaben. */
function GameScreen(props: CardProps) {
  const [viewing, setViewing] = useState<ListedPlayer | null>(null);
  return (
    <>
      {viewing && (
        <OtherBoardScreen game={props.game} userId={props.userId} player={viewing} onBack={() => setViewing(null)} />
      )}
      <div hidden={viewing !== null}>
        <GameSettingsCard {...props} onShowBoard={setViewing} />
      </div>
    </>
  );
}

/**
 * Hat jemand das Spiel vor dem Start offen und kehrt in die App zurück, nachdem der Ersteller gestartet hat, lädt die
 * Seite neu, damit das eigene Brett erscheint (unabhängige Prüfung zu #6, B-4). Nach dem Start halten Brett und
 * Mitspielerliste ihren Stand selbst. Scheitert das Nachsehen ohne Netz, bleibt die Seite, wie sie ist; das nächste
 * Zurückkehren sieht wieder nach. Eine Meldung gäbe es hier nur für etwas, das man gar nicht angetippt hat.
 */
function useStartWhileAway(gameId: string, game: Game | null, onStarted: () => void) {
  const waiting = game !== null && game.startedAt === null;
  useEffect(() => {
    if (!waiting) return;
    let active = true;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void loadGame(gameId).then(({ game: stored }) => {
        if (active && stored?.startedAt) onStarted();
      });
    };
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', check);
    };
    // onStarted ändert sich bei jedem Zeichnen, tut aber immer dasselbe.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sonst meldete sich der Baustein bei jedem Zeichnen neu an
  }, [gameId, waiting]);
}

/**
 * Ein Spiel (Issues #32, #33, #36, #37, #6): laden, dann Brett, Mitspieler und Einstellungen; ohne Netz Meldung mit
 * „Nochmal versuchen“.
 */
export function GamePage({ gameId, ...props }: Props) {
  const [game, setGame] = useState<Game | null>(null);
  const [loaded, setLoaded] = useState<Loaded>({ tasks: [], cells: [], inviteCode: null, players: [] });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    // Spiel, Aufgaben, eigenes Brett, Einladungscode und Mitspieler zusammen, damit die Seite erst erscheint, wenn alles
    // da ist; sonst gäbe es ohne Netz mehrere Meldungen auf einmal. Den Code liefert die Datenbank nur dem Ersteller,
    // das Brett erst nach dem Start (#6); sonst ist es leer.
    void Promise.all([
      loadGame(gameId),
      loadTasks(gameId),
      loadBoard(gameId, props.userId),
      loadInviteCode(gameId),
      loadPlayers(gameId),
    ]).then(([result, tasks, board, invite, players]) => {
      if (!active) return;
      const failed = result.error ?? tasks.error ?? board.error ?? invite.error ?? players.error;
      setGame(failed ? null : result.game);
      setLoaded({ tasks: tasks.tasks, cells: board.cells, inviteCode: invite.code, players: players.players });
      // Ein Spiel, das es nicht (mehr) gibt oder das man nicht sehen darf, führt zurück zu „Meine Spiele“.
      if (!result.game && !failed) props.onBack();
      setError(failed);
    });
    return () => {
      active = false;
    };
    // Nur bei einem anderen Spiel, „Nochmal versuchen“ oder nach dem Start neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onBack ändert sich bei jedem Zeichnen, lädt aber nichts Neues
  }, [gameId, attempt]);

  useStartWhileAway(gameId, game, () => setAttempt((count) => count + 1));

  if (game) {
    return (
      <GameScreen
        // Nach dem Start neu aufbauen, damit das eigene Brett mit dem frisch geladenen Stand erscheint (#6).
        key={`${game.id}-${game.startedAt ?? ''}`}
        game={game}
        loaded={loaded}
        onSaved={setGame}
        onInviteRenewed={(inviteCode) => setLoaded((current) => ({ ...current, inviteCode }))}
        onStarted={() => setAttempt((count) => count + 1)}
        {...props}
      />
    );
  }
  return (
    <WorkScreen>
      <button type="button" className="back" onClick={props.onBack}>
        Zurück
      </button>
      <div className="card" aria-busy={!error || undefined}>
        {error && (
          <>
            <p className="message" role="alert">
              {error}
            </p>
            <button type="button" onClick={() => setAttempt((count) => count + 1)}>
              Nochmal versuchen
            </button>
          </>
        )}
      </div>
    </WorkScreen>
  );
}
