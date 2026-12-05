import { useState, type FormEvent } from 'react';
import { saveDisplayName } from '../lib/auth';
import { checkDisplayName } from '../lib/displayName';
import { BrandScreen, Eyebrow } from './Layout';

type Props = {
  userId: string;
  initialName: string;
  onSaved: (name: string) => void;
  /** Nur beim Ändern; beim ersten Anmelden gibt es kein Zurück, weil ohne Namen nichts geht. */
  onCancel?: () => void;
};

const TOO_SHORT_OR_LONG = 'Der Name muss 2 bis 20 Zeichen lang sein.';

/**
 * Anzeigenamen wählen beim ersten Anmelden oder später ändern (Issue #3, Bildschirm 3, F4, S5, S15). Beim ersten Mal
 * ist es der dritte Schritt der Anmeldung, deshalb wie sie blauviolett (Issue #38).
 */
export function NamePage({ userId, initialName, onSaved, onCancel }: Props) {
  const [name, setName] = useState(initialName);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = checkDisplayName(name);
    if (!checked.ok) {
      setMessage(TOO_SHORT_OR_LONG);
      return;
    }
    setBusy(true);
    const error = await saveDisplayName(userId, checked.name);
    setBusy(false);
    if (error) setMessage(error);
    else onSaved(checked.name);
  }

  return (
    <BrandScreen titleIsHeading={false}>
      {onCancel ? <Eyebrow>Name ändern</Eyebrow> : <Eyebrow step={3}>Dein Name</Eyebrow>}
      <form onSubmit={submit} noValidate>
        <h1 id="name-question">Wie sollen dich die anderen nennen?</h1>
        <input
          aria-labelledby="name-question"
          aria-describedby={message ? 'name-message' : undefined}
          autoComplete="nickname"
          autoCapitalize="words"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {message && (
          <p id="name-message" className="message" role="alert">
            {message}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {onCancel ? 'Speichern' : 'Weiter'}
        </button>
      </form>
      {onCancel && (
        <button type="button" className="secondary" onClick={onCancel}>
          Abbrechen
        </button>
      )}
    </BrandScreen>
  );
}
