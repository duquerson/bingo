import { useEffect, useRef, useState } from 'react';
import { cellNumber, proofLabel, type Cell, type Task } from '../lib/boardRules';
import { PLAY_MESSAGES, canCheckHere, uncheckQuestion } from '../lib/playRules';

/** Was man auf der Karte darf: auf dem eigenen Brett spielen, ein fremdes nur lesen (S7), nach dem Ende nichts (V15). */
export type CardMode = 'play' | 'ended' | 'other';

type Props = {
  cell: Cell;
  size: number;
  /** Fehlt bei Freifeld. */
  task: Task | undefined;
  checkedAt: string | null;
  mode: CardMode;
  /** Nur für den Ersteller, solange das Spiel läuft (S8). */
  onCorrect: (() => void) | null;
  /** Liefert die Meldung oder `null`; bei Erfolg schließt sich die Karte. */
  onCheck: () => Promise<string | null>;
  onUncheck: () => Promise<string | null>;
  onClose: () => void;
};

/**
 * Karte eines Felds (Issue #6): die ganze Aufgabe, bei jeder Größe; auf dem eigenen Brett dazu der Nachweis und, bei
 * Nachweis „keiner“, „Erledigt“ bzw. „Doch nicht erledigt“ mit Rückfrage. Ein echtes Fenster des Browsers (`dialog`),
 * wie das Fenster beim Füllen (#33).
 */
export function PlayCard(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cell-dialog"
      aria-labelledby="play-card-title"
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <h2 id="play-card-title">Feld {cellNumber(props.cell, props.size)}</h2>
      {props.task ? <TaskCard {...props} task={props.task} /> : <p>{PLAY_MESSAGES.freeCell}</p>}
      <button type="button" className="secondary" onClick={props.onClose}>
        Schließen
      </button>
    </dialog>
  );
}

/** Führt „Erledigt“ oder „Zurücknehmen“ aus; ein zweiter Tipp während der Anfrage zählt nicht. */
function useCardAction() {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  async function act(action: () => Promise<string | null>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const error = await action();
    inFlight.current = false;
    setBusy(false);
    setMessage(error);
  }
  return { message, busy, act };
}

/** Inhalt der Karte eines Felds mit Aufgabe. */
function TaskCard({ task, checkedAt, mode, onCorrect, onCheck, onUncheck }: Props & { task: Task }) {
  if (mode === 'other') return <p className="cell-dialog-task">{task.text}</p>;
  return (
    <>
      <p className="cell-dialog-task">{task.text}</p>
      <p>{proofLabel(task.proofTypes)}</p>
      {checkedAt && <p className="card-done">Erledigt</p>}
      {mode === 'ended' && <p>{PLAY_MESSAGES.gameOver}</p>}
      {mode === 'play' && canCheckHere(task.proofTypes) && (
        <CheckButtons text={task.text} checked={checkedAt !== null} onCheck={onCheck} onUncheck={onUncheck} />
      )}
      {mode === 'play' && onCorrect && (
        <button type="button" className="secondary" onClick={onCorrect}>
          Aufgabe korrigieren
        </button>
      )}
    </>
  );
}

type CheckProps = { text: string; checked: boolean; onCheck: Props['onCheck']; onUncheck: Props['onUncheck'] };

/** „Erledigt“ oder „Doch nicht erledigt“ mit Rückfrage (S4, S5); ohne Netz bleibt die Meldung stehen (G7). */
function CheckButtons({ text, checked, onCheck, onUncheck }: CheckProps) {
  const { message, busy, act } = useCardAction();
  const [confirming, setConfirming] = useState(false);
  const alert = message && (
    <p className="message" role="alert">
      {message}
    </p>
  );
  if (confirming) {
    return (
      <>
        <p>{uncheckQuestion(text)}</p>
        {alert}
        <button type="button" disabled={busy} onClick={() => void act(onUncheck)}>
          Zurücknehmen
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={() => setConfirming(false)}>
          Abbrechen
        </button>
      </>
    );
  }
  return (
    <>
      {alert}
      <button
        type="button"
        className={checked ? 'outline' : undefined}
        disabled={busy}
        onClick={() => (checked ? setConfirming(true) : void act(onCheck))}
      >
        {checked ? 'Doch nicht erledigt' : 'Erledigt'}
      </button>
    </>
  );
}
