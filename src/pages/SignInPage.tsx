import { useState, type FormEvent } from 'react';
import { MESSAGES, sendCode, type PendingSignIn } from '../lib/auth';
import { isValidEmail } from '../lib/email';
import { LegalLinks } from './LegalLinks';

type Props = { notice: string | null; onSent: (pending: PendingSignIn) => void };

/** Startseite ohne Anmeldung: Mail-Adresse eingeben, Code anfordern (Issue #3, Bildschirm 1). */
export function SignInPage({ notice, onSent }: Props) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(notice);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      setMessage(MESSAGES.invalidEmail);
      return;
    }
    setBusy(true);
    const error = await sendCode(trimmed);
    setBusy(false);
    if (error) setMessage(error);
    else onSent({ email: trimmed, sentAt: Date.now() });
  }

  return (
    <>
      <main className="page">
        <h1>Bingo</h1>
        <form onSubmit={submit} noValidate>
          <label htmlFor="email">Deine Mail-Adresse</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {message && <p className="message" role="alert">{message}</p>}
          <button type="submit" disabled={busy}>
            Code schicken
          </button>
        </form>
      </main>
      <LegalLinks />
    </>
  );
}
