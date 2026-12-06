import { useRef, useState } from 'react';
import { startGame } from '../lib/boards';
import type { Game } from '../lib/gameRules';
import { PLAY_MESSAGES, endDatePassed, parkedNotice, startQuestion } from '../lib/playRules';
import { ConfirmDialog } from './ConfirmDialog';

type Props = {
  game: Game;
  /** Wie viele Aufgaben unter „Nicht mehr auf dem Brett“ liegen (G11). */
  parkedCount: number;
  onStarted: () => void;
};

/**
 * „Spiel starten“ für den Ersteller, sobald kein Feld mehr leer ist (Issue #6, S1): Rückfrage mit „Starten“ und
 * „Abbrechen“. Ist das Enddatum schon vorbei, kommt gleich die Meldung (G8); die Datenbank prüft das und die leeren
 * Felder trotzdem selbst. Ohne Netz bleibt die Rückfrage mit der Meldung offen (G7).
 */
export function StartGame({ game, parkedCount, onStarted }: Props) {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Ein zweiter Tipp kommt an, bevor der Knopf gesperrt ist; die Sperre greift sofort.
  const inFlight = useRef(false);

  function ask() {
    setMessage(null);
    if (endDatePassed(game.endsOn, new Date())) setMessage(PLAY_MESSAGES.endDatePassed);
    else setAsking(true);
  }

  async function start() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const error = await startGame(game.id);
    inFlight.current = false;
    setBusy(false);
    if (!error) {
      setAsking(false);
      onStarted();
    } else if (error === PLAY_MESSAGES.endDatePassed) {
      // Die Meldung gehört unter den Knopf, wo man danach das Enddatum ändert.
      setAsking(false);
      setMessage(error);
    } else {
      setMessage(error);
    }
  }

  const notice = parkedNotice(parkedCount);
  return (
    <>
      <button type="button" onClick={ask}>
        Spiel starten
      </button>
      {message && !asking && (
        <p className="message" role="alert">
          {message}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          lines={notice ? [startQuestion(game.title), notice] : [startQuestion(game.title)]}
          confirmLabel="Starten"
          busy={busy}
          message={message}
          onConfirm={() => void start()}
          onCancel={() => {
            setAsking(false);
            setMessage(null);
          }}
        />
      )}
    </>
  );
}
