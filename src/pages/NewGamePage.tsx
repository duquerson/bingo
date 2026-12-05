import { useRef, useState, type FormEvent } from 'react';
import { createGame } from '../lib/games';
import {
  GAME_MESSAGES,
  NEW_GAME,
  checkTitle,
  firstAllowedEndDate,
  isEndDateValid,
  type Game,
  type GameSettings,
} from '../lib/gameRules';
import { GameSettingsFields, type FieldMessage } from './GameSettingsFields';
import { WorkScreen } from './Layout';

type Props = { onCreated: (game: Game) => void; onBack: () => void };

/** Prüft die Eingaben vor dem Anlegen; liefert die Meldung zum ersten Fehler oder die bereinigten Einstellungen. */
function validate(settings: GameSettings, now: Date): { message: FieldMessage } | { valid: GameSettings } {
  const title = checkTitle(settings.title);
  if (!title.ok) return { message: { field: 'title', text: title.message } };
  if (settings.endsOn !== null && !isEndDateValid(settings.endsOn, now)) {
    return { message: { field: 'endsOn', text: GAME_MESSAGES.endDateNotFuture } };
  }
  return { valid: { ...settings, title: title.title } };
}

/**
 * „Neues Spiel“ (Issue #32, Szenario A2): alle Einstellungen, angelegt erst mit „Spiel anlegen“. Ohne Netz bleibt
 * alles Eingetippte stehen (G3); die Kennung des Spiels bleibt über Wiederholungen gleich, damit es nicht doppelt
 * entsteht (G4).
 */
export function NewGamePage({ onCreated, onBack }: Props) {
  const [settings, setSettings] = useState<GameSettings>(NEW_GAME);
  const [message, setMessage] = useState<FieldMessage>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [id] = useState(() => crypto.randomUUID());

  // Ein Doppeltipp kommt an, bevor die Seite „busy“ zeigt; die Sperre greift sofort.
  const inFlight = useRef(false);

  function change(next: Partial<GameSettings>) {
    setSettings((current) => ({ ...current, ...next }));
    if (next.endsOn !== undefined) {
      const invalid = next.endsOn !== null && !isEndDateValid(next.endsOn, new Date());
      setMessage(invalid ? { field: 'endsOn', text: GAME_MESSAGES.endDateNotFuture } : null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    setSubmitMessage(null);
    const checked = validate(settings, new Date());
    if ('message' in checked) {
      setMessage(checked.message);
      return;
    }
    setMessage(null);
    setBusy(true);
    inFlight.current = true;
    const { game, error } = await createGame(id, checked.valid);
    inFlight.current = false;
    setBusy(false);
    if (game) onCreated(game);
    else setSubmitMessage(error);
  }

  return (
    <WorkScreen>
      <button type="button" className="back" onClick={onBack}>
        Zurück
      </button>
      <h1>Neues Spiel</h1>
      <form className="card" onSubmit={submit} noValidate>
        <GameSettingsFields
          settings={settings}
          editable={{ settings: true, titleAndEndDate: true }}
          message={message}
          onChange={change}
          onTitleInput={(title) => setSettings((current) => ({ ...current, title }))}
          onTitleDone={() => undefined}
          minEndDate={firstAllowedEndDate(new Date())}
        />
        {submitMessage && (
          <p className="message" role="alert">
            {submitMessage}
          </p>
        )}
        <button type="submit" disabled={busy}>
          Spiel anlegen
        </button>
      </form>
    </WorkScreen>
  );
}
