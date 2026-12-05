import { useEffect, useState, type FormEvent } from 'react';
import { RESEND_WAIT_MS, sendCode, verifyCode, type PendingSignIn } from '../lib/auth';
import { BrandScreen, Eyebrow } from './Layout';

type Props = {
  pending: PendingSignIn;
  /** Meldung von außen, z. B. ein alter Link aus einer früheren Mail (S12). */
  notice: string | null;
  onResent: (pending: PendingSignIn) => void;
  onOtherEmail: () => void;
};

/** Sekunden, bis wieder ein Code verschickt werden darf; zählt jede Sekunde herunter. */
function useSecondsUntilResend(sentAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((sentAt + RESEND_WAIT_MS - now) / 1000));
}

/** Code aus der Mail eingeben (Issue #3, Bildschirm 2); neuer Code erst nach 60 Sekunden (S13). */
export function CodePage({ pending, notice, onResent, onOtherEmail }: Props) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(notice);
  const [busy, setBusy] = useState(false);
  const secondsLeft = useSecondsUntilResend(pending.sentAt);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const error = await verifyCode(pending.email, code);
    setBusy(false);
    setMessage(error);
  }

  async function resend() {
    setBusy(true);
    const error = await sendCode(pending.email);
    setBusy(false);
    setMessage(error);
    if (!error) onResent({ email: pending.email, sentAt: Date.now() });
  }

  return (
    <BrandScreen>
      <Eyebrow step={2}>Code eingeben</Eyebrow>
      <form onSubmit={submit} noValidate>
        <p>Wir haben dir einen Code an {pending.email} geschickt.</p>
        <input
          aria-label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          // Eingefügte Codes bringen manchmal Leerzeichen mit; zählen tun nur die Ziffern.
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        {message && <p className="message" role="alert">{message}</p>}
        <button type="submit" disabled={busy || code.length !== 6}>
          Anmelden
        </button>
      </form>
      <button type="button" className="secondary" disabled={busy || secondsLeft > 0} onClick={resend}>
        Neuen Code schicken{secondsLeft > 0 ? ` (in ${secondsLeft} s)` : ''}
      </button>
      <button type="button" className="secondary" onClick={onOtherEmail}>
        Andere Mail-Adresse
      </button>
    </BrandScreen>
  );
}
