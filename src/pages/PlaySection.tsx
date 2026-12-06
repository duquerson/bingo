import { useEffect, useState } from 'react';
import { cellNumber, isFreeCell, needsKeyword, taskAt, type Cell, type Task } from '../lib/boardRules';
import { checkCell, loadBoard, uncheckCell } from '../lib/boards';
import { gameStatus, type Game } from '../lib/gameRules';
import { doneLabel, placeOnBoard, type BoardCell } from '../lib/playRules';
import { loadTasks } from '../lib/tasks';
import { useOpenCell } from './BoardSection';
import { CellDialog } from './CellDialog';
import { Eyebrow, WorkScreen } from './Layout';
import { PlayCard, type CardMode } from './PlayCard';
import { ProofIcons } from './ProofIcons';

/** Aufgaben und Brett einer Person, wie zuletzt geladen. */
export type PlayState = { tasks: Task[]; cells: BoardCell[] };

/**
 * Hält Aufgaben und Brett einer Person und lädt beides neu, wenn man in die App zurückkehrt; dazwischen gibt es keine
 * Live-Aktualisierung (Akzeptanzkriterium „Stand beim Öffnen bzw. beim Zurückkehren in die App“). Ohne `initial`
 * lädt es sofort (fremdes Brett, S7).
 */
function usePlay(gameId: string, ownerId: string, initial: PlayState | null) {
  const [state, setState] = useState<PlayState | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const reload = () => {
      if (document.visibilityState !== 'visible') return;
      void Promise.all([loadTasks(gameId), loadBoard(gameId, ownerId)]).then(([tasks, board]) => {
        if (!active) return;
        const failed = tasks.error ?? board.error;
        setError(failed);
        if (!failed) setState({ tasks: tasks.tasks, cells: board.cells });
      });
    };
    if (initial === null || attempt > 0) reload();
    document.addEventListener('visibilitychange', reload);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', reload);
    };
    // `initial` zählt nur beim ersten Mal; danach hält dieser Baustein den Stand selbst.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sonst lüde jedes Zeichnen der Spielseite neu
  }, [gameId, ownerId, attempt]);

  return { state, setState, error, retry: () => setAttempt((count) => count + 1) };
}

type CellProps = {
  cell: Cell;
  size: number;
  task: Task | undefined;
  free: boolean;
  checked: boolean;
  onTap: () => void;
};

/** Was auf einem Feld steht: bei 6×6 und 7×7 das Stichwort (SPL-06), sonst die Aufgabe; das Freifeld zeigt „Frei“. */
function cellLabel(task: Task | undefined, size: number, free: boolean): string {
  if (free) return 'Frei';
  if (!task) return '';
  return needsKeyword(size) && task.keyword ? task.keyword : task.text;
}

/**
 * Ein Feld nach dem Start; vorgelesen z. B. „Feld 7: Glühwein getrunken, erledigt“. Das Freifeld ist immer erledigt und
 * lässt sich antippen, damit die Karte sagt, warum (G9).
 */
function PlayCell({ cell, size, task, free, checked, onTap }: CellProps) {
  const label = cellLabel(task, size, free);
  return (
    <button
      type="button"
      data-cell
      className={free ? 'cell free' : checked ? 'cell done' : 'cell'}
      disabled={!free && !task}
      onClick={onTap}
    >
      <span className="visually-hidden">{`Feld ${cellNumber(cell, size)}: ${task || free ? '' : 'leer'}`}</span>
      {label && <span className="cell-text">{label}</span>}
      {(free || checked) && <span className="visually-hidden">, erledigt</span>}
      {checked && (
        <span className="cell-check" aria-hidden="true">
          ✓
        </span>
      )}
      {task && <ProofIcons types={task.proofTypes} />}
    </button>
  );
}

type GridProps = { game: Game; placed: Task[]; cells: BoardCell[]; onTap: (cell: Cell) => void };

/** Das Brett nach dem Start: je Feld Aufgabe (bei 6×6 und 7×7 das Stichwort), Nachweis und, wenn erledigt, ein Haken. */
function PlayGrid({ game, placed, cells, onTap }: GridProps) {
  const { size, freeCell } = game;
  return (
    <div
      className="board"
      data-testid="brett"
      data-size={size}
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: size * size }, (_, index) => {
        const cell = { row: Math.floor(index / size), column: index % size };
        const task = taskAt(placed, cell);
        const checked = cells.some((entry) => entry.taskId === task?.id && entry.checkedAt !== null);
        return (
          <PlayCell
            key={index}
            cell={cell}
            size={size}
            task={task}
            free={isFreeCell(cell, size, freeCell)}
            checked={checked}
            onTap={() => onTap(cell)}
          />
        );
      })}
    </div>
  );
}

type BoardProps = {
  game: Game;
  ownerId: string;
  /** Wer zusieht; nur auf dem eigenen Brett lässt sich abhaken (V16). */
  userId: string;
  state: PlayState;
  setState: (change: (state: PlayState | null) => PlayState | null) => void;
};

/** Ändert den Haken einer Aufgabe im angezeigten Stand, nachdem die Datenbank ihn gespeichert hat. */
function withChecked(taskId: string, checkedAt: string | null) {
  return (state: PlayState | null) =>
    state && { ...state, cells: state.cells.map((cell) => (cell.taskId === taskId ? { ...cell, checkedAt } : cell)) };
}

/** Was die Karte erlaubt: fremdes Brett nur lesen (V16), eigenes nach dem Ende nichts mehr (V15), sonst spielen. */
function cardModeOf(game: Game, ownerId: string, userId: string): CardMode {
  if (ownerId !== userId) return 'other';
  return gameStatus(game, new Date()) === 'ended' ? 'ended' : 'play';
}

/**
 * „Erledigt“ und „Doch nicht erledigt“: erst speichern, dann anzeigen und die Karte schließen; sonst bleibt sie mit der
 * Meldung offen und nichts ändert sich (G7).
 */
function useCheck(task: Task | undefined, setState: BoardProps['setState'], close: () => void) {
  return async (checked: boolean): Promise<string | null> => {
    if (!task) return null;
    const result = checked ? await checkCell(task.id) : { checkedAt: null, error: await uncheckCell(task.id) };
    if (result.error) return result.error;
    setState(withChecked(task.id, result.checkedAt));
    close();
    return null;
  };
}

/**
 * Zähler, Brett und Karte eines gestarteten Spiels. Der Ersteller korrigiert von der Karte aus (S8), mit dem Fenster
 * aus #33; „Speichern und weiter“ folgt dabei den Feldern seines eigenen Bretts.
 */
function PlayBoard({ game, ownerId, userId, state, setState }: BoardProps) {
  const placed = placeOnBoard(state.tasks, state.cells);
  const setTasks = (change: (tasks: Task[]) => Task[]) =>
    setState((current) => current && { ...current, tasks: change(current.tasks) });
  const { open, setOpen, saved } = useOpenCell(
    { tasks: placed, setTasks, size: game.size, freeCell: game.freeCell },
    true,
  );
  const [correcting, setCorrecting] = useState(false);
  const mode = cardModeOf(game, ownerId, userId);
  const task = open ? taskAt(placed, open) : undefined;
  const checkedAt = state.cells.find((cell) => cell.taskId === task?.id)?.checkedAt ?? null;
  const change = useCheck(task, setState, () => setOpen(null));

  return (
    <>
      <p className="board-count">{doneLabel(state.cells, game.size, game.freeCell)}</p>
      <PlayGrid
        game={game}
        placed={placed}
        cells={state.cells}
        onTap={(cell) => {
          setCorrecting(false);
          setOpen(cell);
        }}
      />
      {open && correcting && (
        <CellDialog
          key={`${open.row}-${open.column}`}
          gameId={game.id}
          size={game.size}
          freeCell={game.freeCell}
          tasks={placed}
          defaultProofTypes={game.defaultProofTypes}
          cell={open}
          task={task}
          mode="correct"
          onSaved={saved}
          onCleared={() => setOpen(null)}
          onSwap={() => undefined}
          onClose={() => setOpen(null)}
        />
      )}
      {open && !correcting && (
        <PlayCard
          cell={open}
          size={game.size}
          task={task}
          checkedAt={checkedAt}
          mode={mode}
          onCorrect={game.creatorId === userId && mode === 'play' ? () => setCorrecting(true) : null}
          onCheck={() => change(true)}
          onUncheck={() => change(false)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/**
 * Neuladen eines Bretts ist gescheitert (etwa ohne Netz beim Zurückkehren in die App): Meldung mit „Nochmal
 * versuchen“. Der zuletzt geladene Stand bleibt darüber stehen; ein gelungenes Neuladen nimmt die Meldung weg.
 */
function ReloadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <>
      <p className="message" role="alert">
        {message}
      </p>
      <button type="button" onClick={onRetry}>
        Nochmal versuchen
      </button>
    </>
  );
}

type OwnProps = { game: Game; userId: string; initial: PlayState };

/** Das eigene Brett nach dem Start (Issue #6), auf der Spielseite an der Stelle des Bretts aus #33. */
export function OwnBoard({ game, userId, initial }: OwnProps) {
  const { state, setState, error, retry } = usePlay(game.id, userId, initial);
  return (
    <section aria-labelledby="board-title">
      <Eyebrow>
        <span id="board-title">Brett</span>
      </Eyebrow>
      {state && <PlayBoard game={game} ownerId={userId} userId={userId} state={state} setState={setState} />}
      {error && <ReloadFailed message={error} onRetry={retry} />}
    </section>
  );
}

type OtherProps = { game: Game; userId: string; player: { userId: string; name: string }; onBack: () => void };

/** „Brett von Ben“ (S7): nur lesen, Stand beim Öffnen und beim Zurückkehren in die App. */
export function OtherBoardScreen({ game, userId, player, onBack }: OtherProps) {
  const { state, setState, error, retry } = usePlay(game.id, player.userId, null);
  useEffect(() => window.scrollTo(0, 0), []);
  return (
    <WorkScreen>
      <button type="button" className="back" onClick={onBack}>
        Zurück
      </button>
      <h1>Brett von {player.name}</h1>
      {state && <PlayBoard game={game} ownerId={player.userId} userId={userId} state={state} setState={setState} />}
      {!state && <div className="card" aria-busy={!error || undefined} />}
      {error && <ReloadFailed message={error} onRetry={retry} />}
    </WorkScreen>
  );
}
