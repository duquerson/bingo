import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  cellNumber,
  checkTask,
  duplicateHint,
  needsKeyword,
  proofLabel,
  suggestKeyword,
  type Cell,
  type Task,
} from '../lib/boardRules';
import { PROOF_TYPE_LABELS, toggleProofType, type ProofType } from '../lib/gameRules';
import { correctTask, deleteTask, saveTask } from '../lib/tasks';

/**
 * Was das Fenster erlaubt: vor dem Start alles (`fill`), nach dem Start nur Text und Stichwort (`correct`, BRT-05),
 * für Mitspieler und nach dem Ende nur lesen (`read`).
 */
export type DialogMode = 'fill' | 'correct' | 'read';

type Board = { gameId: string; size: number; freeCell: boolean; tasks: Task[]; defaultProofTypes: ProofType[] };

type Props = Board & {
  cell: Cell;
  task: Task | undefined;
  mode: DialogMode;
  /** Gespeichert; `next` heißt „Speichern und weiter“. */
  onSaved: (task: Task, next: boolean) => void;
  onCleared: (id: string) => void;
  onSwap: () => void;
  onClose: () => void;
};

/**
 * Fenster eines Felds (Issue #33). Ein echtes Fenster des Browsers (`dialog`): Es liegt über der Seite, die Seite
 * dahinter lässt sich so lange nicht bedienen, und „Escape“ oder die Zurück-Geste schließen es.
 */
export function CellDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cell-dialog"
      aria-labelledby="cell-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <h2 id="cell-dialog-title">Feld {cellNumber(props.cell, props.size)}</h2>
      {props.mode === 'read' ? <ReadOnly task={props.task} onClose={props.onClose} /> : <TaskForm {...props} />}
    </dialog>
  );
}

/** Für Mitspieler: Aufgabe und Nachweis zum Lesen, z. B. „Nachweis: Foto oder Bestätigung“ (M6). */
function ReadOnly({ task, onClose }: { task: Task | undefined; onClose: () => void }) {
  return (
    <>
      <p className="cell-dialog-task">{task?.text}</p>
      <p>{proofLabel(task?.proofTypes ?? ['none'])}</p>
      <button type="button" onClick={onClose}>
        Schließen
      </button>
    </>
  );
}

type Message = { field: 'text' | 'keyword' | 'form'; text: string } | null;

/** Stichwort mit Vorschlag: Es folgt dem ersten Wort der Aufgabe, bis Tom es selbst ändert (B3). */
function useKeyword(task: Task | undefined) {
  const [keyword, setKeyword] = useState(task?.keyword ?? suggestKeyword(task?.text ?? ''));
  const [touched, setTouched] = useState(task?.keyword != null && task.keyword !== suggestKeyword(task.text));
  return {
    keyword,
    typed: (value: string) => {
      setTouched(true);
      setKeyword(value);
    },
    followText: (text: string) => {
      if (!touched) setKeyword(suggestKeyword(text));
    },
  };
}

/** Zustand und Speichern des Fensters; ohne Netz bleibt alles Eingetippte samt Häkchen stehen (G6, M10). */
function useTaskForm(props: Props) {
  const { cell, task, mode, size } = props;
  const [id] = useState(() => task?.id ?? crypto.randomUUID());
  const [text, setText] = useState(task?.text ?? '');
  const keyword = useKeyword(task);
  const [proofTypes, setProofTypes] = useState(task?.proofTypes ?? props.defaultProofTypes);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  async function save(next: boolean) {
    const checked = checkTask(text, keyword.keyword, size);
    if (!checked.ok) {
      setMessage({ field: checked.field, text: checked.message });
      return;
    }
    // Bis 5×5 bleibt ein früher eingegebenes Stichwort unberührt, falls das Brett wieder größer wird.
    const input = { text: checked.text, keyword: needsKeyword(size) ? checked.keyword : (task?.keyword ?? null) };
    setBusy(true);
    const result =
      mode === 'correct'
        ? await correctTask(id, input)
        : await saveTask(props.gameId, cell, id, task === undefined, { ...input, proofTypes });
    setBusy(false);
    if (result.task) props.onSaved(result.task, next);
    else setMessage({ field: 'form', text: result.error ?? '' });
  }

  async function clear() {
    setBusy(true);
    const error = await deleteTask(id);
    setBusy(false);
    if (error) setMessage({ field: 'form', text: error });
    else props.onCleared(id);
  }

  function typeText(value: string) {
    setText(value);
    keyword.followText(value);
  }

  return { text, typeText, keyword, proofTypes, setProofTypes, message, busy, save, clear };
}

/** Eingaben eines Felds: Aufgabe, bei 6×6 und 7×7 das Stichwort, die Häkchen für den Nachweis und die Knöpfe. */
function TaskForm(props: Props) {
  const form = useTaskForm(props);
  // Nach dem Start darf auch das Stichwort nicht leer werden (unabhängige Prüfung, Befund 1).
  const keywordMissing = props.mode === 'correct' && needsKeyword(props.size) && form.keyword.keyword.trim() === '';
  const blocked = form.busy || form.text.trim() === '' || keywordMissing;
  const messageAt = (field: NonNullable<Message>['field']) => (form.message?.field === field ? form.message.text : null);
  const formMessage = messageAt('form');
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!blocked) void form.save(false);
      }}
    >
      <TaskText
        value={form.text}
        onChange={form.typeText}
        message={messageAt('text')}
        hint={duplicateHint(form.text, props.tasks, props.size, props.freeCell, props.task?.id ?? null)}
      />
      {needsKeyword(props.size) && (
        <KeywordField
          value={form.keyword.keyword}
          onChange={form.keyword.typed}
          message={messageAt('keyword')}
        />
      )}
      <ProofTypeChecks value={form.proofTypes} disabled={props.mode !== 'fill'} onChange={form.setProofTypes} />
      {formMessage && <Alert id="task-form-message">{formMessage}</Alert>}
      <button type="submit" disabled={blocked}>
        Speichern
      </button>
      <button type="button" disabled={blocked} onClick={() => void form.save(true)}>
        Speichern und weiter
      </button>
      {props.mode === 'fill' && props.task && (
        <FillButtons busy={form.busy} onSwap={props.onSwap} onClear={() => void form.clear()} />
      )}
      <button type="button" className="secondary" onClick={props.onClose}>
        Abbrechen
      </button>
    </form>
  );
}

/** Feld „Stichwort“, nur bei 6×6 und 7×7 (SPL-06). */
function KeywordField({ value, onChange, message }: { value: string; onChange: (value: string) => void; message: string | null }) {
  return (
    <>
      <label htmlFor="task-keyword">Stichwort</label>
      <input
        id="task-keyword"
        value={value}
        autoCapitalize="sentences"
        enterKeyHint="done"
        aria-describedby={message ? 'task-keyword-message' : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {message && <Alert id="task-keyword-message">{message}</Alert>}
    </>
  );
}

/** „Tauschen“ und „Feld leeren“; beides nur vor dem Start und nur bei einem gefüllten Feld. */
function FillButtons({ busy, onSwap, onClear }: { busy: boolean; onSwap: () => void; onClear: () => void }) {
  return (
    <>
      <button type="button" className="secondary" disabled={busy} onClick={onSwap}>
        Tauschen
      </button>
      <button type="button" className="danger" disabled={busy} onClick={onClear}>
        Feld leeren
      </button>
    </>
  );
}

type TaskTextProps = { value: string; onChange: (value: string) => void; message: string | null; hint: string | null };

/** Feld „Aufgabe“ mit Meldung und dem Hinweis auf eine gleiche Aufgabe („Steht schon auf Feld 7.“, B7). */
function TaskText({ value, onChange, message, hint }: TaskTextProps) {
  return (
    <>
      <label htmlFor="task-text">Aufgabe</label>
      <textarea
        id="task-text"
        rows={3}
        value={value}
        autoCapitalize="sentences"
        enterKeyHint="done"
        aria-describedby={message ? 'task-text-message' : hint ? 'task-text-hint' : undefined}
        // Eine Aufgabe ist eine Zeile; die Eingabetaste speichert, statt eine neue Zeile anzufangen.
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
      />
      {message && <Alert id="task-text-message">{message}</Alert>}
      {hint && (
        <p id="task-text-hint" className="hint">
          {hint}
        </p>
      )}
    </>
  );
}

/** Die vier Häkchen „Keiner“, „Foto“, „Video“, „Bestätigung“ mit denselben Regeln wie die Voreinstellung (#32). */
function ProofTypeChecks({ value, disabled, onChange }: { value: ProofType[]; disabled: boolean; onChange: (types: ProofType[]) => void }) {
  return (
    <fieldset className="proof-types" disabled={disabled}>
      <legend>Nachweis</legend>
      {(Object.entries(PROOF_TYPE_LABELS) as [ProofType, string][]).map(([type, label]) => (
        <label key={type} className="switch">
          <input
            type="checkbox"
            checked={value.includes(type)}
            onChange={(event) => onChange(toggleProofType(value, type, event.target.checked))}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Alert({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="message" role="alert">
      {children}
    </p>
  );
}
