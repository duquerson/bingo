import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Task } from '../lib/boardRules';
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
import { loadTasks } from '../lib/tasks';
import { BoardSection } from './BoardSection';
import { GameSettingsFields, type FieldMessage } from './GameSettingsFields';
import { InviteCard } from './InviteCard';
import { Eyebrow, WorkScreen } from './Layout';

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

/**
 * Brett und Einstellungen eines geladenen Spiels; nur der Ersteller ändert, Mitspieler sehen die Einstellungen
 * gesperrt (Szenario V1) und das Brett nur lesend (#33).
 */
function GameSettingsCard({
  game,
  tasks,
  inviteCode,
  userId,
  onSaved,
  onBack,
  onDeleted,
}: { game: Game; tasks: Task[]; inviteCode: string | null; onSaved: (game: Game) => void } & Omit<Props, 'gameId'>) {
  const now = new Date();
  const editable = editableParts(game, userId, now);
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
      {/* Einladen nur der Ersteller und nur, solange man noch beitreten kann (Issue #36). */}
      {inviteCode && gameStatus(game, now) !== 'ended' && <InviteCard code={inviteCode} title={game.title} />}
      <BoardSection game={game} initialTasks={tasks} userId={userId} size={draft.size} freeCell={draft.freeCell} />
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

/** Ein Spiel (Issues #32, #33, #36): laden, dann Brett und Einstellungen; ohne Netz Meldung mit „Nochmal versuchen“. */
export function GamePage({ gameId, ...props }: Props) {
  const [game, setGame] = useState<Game | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    // Spiel, Aufgaben und Einladungscode zusammen, damit die Seite erst erscheint, wenn alles da ist; sonst gäbe es ohne
    // Netz zwei Meldungen auf einmal. Den Code liefert die Datenbank nur dem Ersteller, sonst ist er leer.
    void Promise.all([loadGame(gameId), loadTasks(gameId), loadInviteCode(gameId)]).then(([result, loaded, invite]) => {
      if (!active) return;
      const failed = result.error ?? loaded.error ?? invite.error;
      setGame(failed ? null : result.game);
      setTasks(loaded.tasks);
      setInviteCode(invite.code);
      // Ein Spiel, das es nicht (mehr) gibt oder das man nicht sehen darf, führt zurück zu „Meine Spiele“.
      if (!result.game && !failed) props.onBack();
      setError(failed);
    });
    return () => {
      active = false;
    };
    // Nur bei einem anderen Spiel oder „Nochmal versuchen“ neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onBack ändert sich bei jedem Zeichnen, lädt aber nichts Neues
  }, [gameId, attempt]);

  if (game) return <GameSettingsCard key={game.id} game={game} tasks={tasks} inviteCode={inviteCode} onSaved={setGame} {...props} />;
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
