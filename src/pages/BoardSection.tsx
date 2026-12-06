import { useEffect, useRef, useState } from 'react';
import {
  TASK_MESSAGES,
  cellNumber,
  firstEmptyCell,
  isFreeCell,
  missingCount,
  missingLabel,
  needsKeyword,
  nextCell,
  offBoardTasks,
  taskAt,
  type Cell,
  type Task,
} from '../lib/boardRules';
import { tasksNeeded, type Game } from '../lib/gameRules';
import { loadCreatorName, loadTasks, placeTask, swapCells } from '../lib/tasks';
import { CellDialog, type DialogMode } from './CellDialog';
import { Eyebrow } from './Layout';
import { OwnBoard, type PlayState } from './PlaySection';
import { ProofIcons } from './ProofIcons';
import { StartGame } from './StartGame';

type Props = {
  game: Game;
  /** Aufgaben und eigenes Brett, wie sie zusammen mit dem Spiel geladen wurden; das Brett gibt es erst nach dem Start. */
  initial: PlayState;
  userId: string;
  /** Größe und Freifeld wie gerade eingestellt, auch wenn das Speichern noch läuft; so passt das Brett sofort. */
  size: number;
  freeCell: boolean;
  /** Nach „Spiel starten“ lädt die Spielseite neu (#6). */
  onStarted: () => void;
};

/**
 * Was die angemeldete Person vor dem Start mit dem Brett tun darf: der Ersteller füllt, alle anderen lesen. Nach dem
 * Start korrigiert der Ersteller von der Karte seines Bretts aus (#6). Die Datenbank prüft dasselbe noch einmal selbst.
 */
function modeOf(game: Game, userId: string): DialogMode {
  return game.creatorId === userId ? 'fill' : 'read';
}

/**
 * Lädt die Aufgaben neu, sobald sich das Spiel ändert (z. B. Größe oder Freifeld gespeichert, weil die Datenbank dann
 * Aufgaben nach „Nicht mehr auf dem Brett“ verschiebt) und nach Tauschen oder Zurückholen. Beim ersten Zeichnen nicht:
 * Die Aufgaben kommen dann zusammen mit dem Spiel.
 */
function useTasks(game: Game, initial: Task[]) {
  const [tasks, setTasks] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let active = true;
    void loadTasks(game.id).then((result) => {
      if (!active) return;
      setError(result.error);
      if (!result.error) setTasks(result.tasks);
    });
    return () => {
      active = false;
    };
  }, [game, attempt]);
  return { tasks, setTasks, error, setError, reload: () => setAttempt((count) => count + 1) };
}

type Board = { tasks: Task[]; setTasks: (change: (tasks: Task[]) => Task[]) => void; size: number; freeCell: boolean };

/**
 * Welches Feld gerade im Fenster offen ist; „Speichern und weiter“ öffnet das nächste (B1). Nach dem Start lassen sich
 * nur gefüllte Felder korrigieren, deshalb springt es dann zum nächsten gefüllten. Nach dem Start (#6) bekommt es die
 * Aufgaben so, wie sie auf dem eigenen Brett liegen.
 */
export function useOpenCell({ tasks, setTasks, size, freeCell }: Board, onlyFilled: boolean) {
  const [open, setOpen] = useState<Cell | null>(null);

  function following(cell: Cell): Cell | null {
    let next = nextCell(cell, size, freeCell);
    while (next && onlyFilled && !taskAt(tasks, next)) next = nextCell(next, size, freeCell);
    return next;
  }

  return {
    open,
    setOpen,
    saved: (task: Task, next: boolean) => {
      setTasks((current) => [...current.filter((entry) => entry.id !== task.id), task]);
      setOpen(next && open ? following(open) : null);
    },
    cleared: (id: string) => {
      setTasks((current) => current.filter((entry) => entry.id !== id));
      setOpen(null);
    },
  };
}

/** Tauschen (B4): erst „Tauschen“ im Fenster, dann das andere Feld antippen; dasselbe Feld noch einmal bricht ab. */
function useSwap(gameId: string, onDone: (error: string | null) => void) {
  const [from, setFrom] = useState<Cell | null>(null);
  return {
    from,
    start: setFrom,
    cancel: () => setFrom(null),
    with: async (cell: Cell) => {
      setFrom(null);
      if (!from || (from.row === cell.row && from.column === cell.column)) return;
      onDone(await swapCells(gameId, from, cell));
    },
  };
}

/**
 * Das Brett eines Spiels: vor dem Start füllt es der Ersteller (Issue #33) und startet das Spiel; Mitspieler sehen es
 * dann nur lesend und nur bei eingeschaltetem Schalter. Nach dem Start hat jeder sein eigenes Brett (#6).
 */
export function BoardSection(props: Props) {
  if (props.game.startedAt !== null)
    return <OwnBoard game={props.game} userId={props.userId} initial={props.initial} />;
  return <PreparationBoard {...props} />;
}

/** Das Brett vor dem Start (Issue #33): füllen, tauschen, zurückholen, starten (#6); Mitspieler nur lesend. */
function PreparationBoard({ game, initial, userId, size, freeCell, onStarted }: Props) {
  const { tasks, setTasks, error, setError, reload } = useTasks(game, initial.tasks);
  const mode = modeOf(game, userId);
  const { open, setOpen, saved, cleared } = useOpenCell({ tasks, setTasks, size, freeCell }, mode !== 'fill');
  const swap = useSwap(game.id, (failed) => {
    setError(failed);
    reload();
  });
  const visible = game.creatorId === userId || game.startedAt !== null || game.tasksVisibleBeforeStart;

  if (!visible) return <Waiting creatorId={game.creatorId} />;

  return (
    <section aria-labelledby="board-title">
      <Eyebrow>
        <span id="board-title">Brett</span>
      </Eyebrow>
      <BoardGrid
        tasks={tasks}
        size={size}
        freeCell={freeCell}
        mode={mode}
        swapFrom={swap.from}
        onTap={(cell) => (swap.from ? void swap.with(cell) : setOpen(cell))}
      />
      {mode === 'fill' && (
        <FillStatus
          game={game}
          tasks={tasks}
          size={size}
          freeCell={freeCell}
          swapping={swap.from !== null}
          onCancelSwap={swap.cancel}
          onError={setError}
          onPlaced={reload}
          onStarted={onStarted}
        />
      )}
      {error && <BoardError text={error} />}
      {open && (
        <CellDialog
          key={`${open.row}-${open.column}`}
          gameId={game.id}
          size={size}
          freeCell={freeCell}
          tasks={tasks}
          defaultProofTypes={game.defaultProofTypes}
          cell={open}
          task={taskAt(tasks, open)}
          mode={mode}
          onSaved={saved}
          onCleared={cleared}
          onSwap={() => {
            swap.start(open);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function BoardError({ text }: { text: string }) {
  return (
    <p className="message" role="alert">
      {text}
    </p>
  );
}

type GridProps = {
  tasks: Task[];
  size: number;
  freeCell: boolean;
  mode: DialogMode;
  swapFrom: Cell | null;
  onTap: (cell: Cell) => void;
};

/** Die Felder des Bretts, zeilenweise; das Freifeld zeigt „Frei“ und lässt sich nicht antippen. */
function BoardGrid({ tasks, size, freeCell, mode, swapFrom, onTap }: GridProps) {
  return (
    <div
      className="board"
      data-testid="brett"
      data-size={size}
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: size * size }, (_, index) => {
        const cell = { row: Math.floor(index / size), column: index % size };
        if (isFreeCell(cell, size, freeCell)) {
          return (
            <span key={index} data-cell className="cell free">
              Frei
            </span>
          );
        }
        const task = taskAt(tasks, cell);
        return (
          <BoardCell
            key={index}
            cell={cell}
            size={size}
            task={task}
            // Leere Felder füllt nur der Ersteller vor dem Start; Tauschen geht auch mit einem leeren Feld.
            disabled={mode !== 'fill' && task === undefined}
            picked={swapFrom?.row === cell.row && swapFrom.column === cell.column}
            onTap={() => onTap(cell)}
          />
        );
      })}
    </div>
  );
}

type CellProps = {
  cell: Cell;
  size: number;
  task: Task | undefined;
  disabled: boolean;
  picked: boolean;
  onTap: () => void;
};

/** Ein Feld: Aufgabe (bei 6×6 und 7×7 das Stichwort) und in der Ecke die Zeichen für den Nachweis. */
function BoardCell({ cell, size, task, disabled, picked, onTap }: CellProps) {
  const label = task ? (needsKeyword(size) && task.keyword ? task.keyword : task.text) : '';
  return (
    <button
      type="button"
      data-cell
      className={picked ? 'cell picked' : 'cell'}
      aria-pressed={picked || undefined}
      disabled={disabled}
      onClick={onTap}
    >
      {/* Vorgelesen wird „Feld 3: Kopfstand mit Skiern“, dann „Nachweis: Foto oder Bestätigung“ (ProofIcons). */}
      <span className="visually-hidden">{`Feld ${cellNumber(cell, size)}: ${task ? '' : 'leer'}`}</span>
      {label && <span className="cell-text">{label}</span>}
      {task && <ProofIcons types={task.proofTypes} />}
    </button>
  );
}

type FillProps = {
  game: Game;
  tasks: Task[];
  size: number;
  freeCell: boolean;
  swapping: boolean;
  onCancelSwap: () => void;
  onError: (error: string | null) => void;
  onPlaced: () => void;
  onStarted: () => void;
};

/**
 * Für den Ersteller vor dem Start: wie viel noch fehlt oder, wenn nichts mehr fehlt, „Spiel starten“ (#6); der Hinweis
 * beim Tauschen und „Nicht mehr auf dem Brett“.
 */
function FillStatus({ game, tasks, size, freeCell, swapping, onCancelSwap, onError, onPlaced, onStarted }: FillProps) {
  const missing = missingLabel(missingCount(tasks, size, freeCell));
  const parked = offBoardTasks(tasks, size, freeCell);
  const empty = firstEmptyCell(tasks, size, freeCell);

  async function bringBack(task: Task) {
    if (!empty) return;
    onError(await placeTask(task.id, empty));
    onPlaced();
  }

  return (
    <>
      {swapping ? (
        <div className="swap-hint" role="status">
          <p>{TASK_MESSAGES.pickSwapTarget}</p>
          <button type="button" className="secondary" onClick={onCancelSwap}>
            Abbrechen
          </button>
        </div>
      ) : (
        <div className="board-status">
          <p>Nötig sind {tasksNeeded(size, freeCell)} Aufgaben.</p>
          {missing ? <p>{missing}</p> : <StartGame game={game} parkedCount={parked.length} onStarted={onStarted} />}
        </div>
      )}
      {parked.length > 0 && (
        <div className="card parked">
          <Eyebrow>
            <span id={`parked-${game.id}`}>Nicht mehr auf dem Brett</span>
          </Eyebrow>
          <ul aria-labelledby={`parked-${game.id}`}>
            {parked.map((task) => (
              <li key={task.id}>
                <span>{task.text}</span>
                <button type="button" className="secondary" disabled={!empty} onClick={() => void bringBack(task)}>
                  Zurückholen
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** Mitspieler vor dem Start bei ausgeschaltetem Schalter: „Tom bereitet das Brett noch vor.“ (V6). */
function Waiting({ creatorId }: { creatorId: string }) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadCreatorName(creatorId).then((result) => {
      if (!active) return;
      setName(result.name);
      setError(result.error);
    });
    return () => {
      active = false;
    };
  }, [creatorId]);

  return (
    <section className="card" aria-busy={(!name && !error) || undefined}>
      {name && <p>{name} bereitet das Brett noch vor.</p>}
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
