import { useState, type FormEvent } from 'react';
import { INVITE_MESSAGES, isCodeFormat, normalizeCode } from '../lib/inviteRules';
import { WorkScreen } from './Layout';

type Props = { initialCode: string; onFound: (code: string) => void; onBack: () => void };

/**
 * „Spiel beitreten“ in der App (Issue #36, E4): Code eingeben, Groß-/Kleinschreibung egal. Danach kommt erst die
 * Einladungsseite; ob es den Code gibt, prüft dort die Datenbank.
 */
export function JoinPage({ initialCode, onFound, onBack }: Props) {
  const [code, setCode] = useState(initialCode);
  const [message, setMessage] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizeCode(code);
    // Ein Code in falscher Form kann nicht gelten; dafür braucht es keine Anfrage und keinen Fehlversuch.
    if (isCodeFormat(normalized)) onFound(normalized);
    else setMessage(INVITE_MESSAGES.invalid);
  }

  return (
    <WorkScreen>
      <button type="button" className="back" onClick={onBack}>
        Zurück
      </button>
      <h1>Spiel beitreten</h1>
      <form className="card" onSubmit={submit} noValidate>
        <label htmlFor="invite-code">Code</label>
        <input
          id="invite-code"
          className="invite-code"
          aria-describedby={message ? 'invite-code-message' : undefined}
          // Ohne Autokorrektur und Wortvorschläge, die aus einem Code ein Wort machen würden.
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {message && (
          <p id="invite-code-message" className="message" role="alert">
            {message}
          </p>
        )}
        <button type="submit">Weiter</button>
      </form>
    </WorkScreen>
  );
}
