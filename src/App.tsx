import { useEffect, useState } from 'react';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import {
  consumeSignInLink,
  forgetPendingSignIn,
  loadDisplayName,
  loadPendingSignIn,
  MESSAGES,
  signOutThisDevice,
  type PendingSignIn,
} from './lib/auth';
import { supabase } from './lib/supabase';
import { CodePage } from './pages/CodePage';
import { HomePage } from './pages/HomePage';
import { NamePage } from './pages/NamePage';
import { SignInPage } from './pages/SignInPage';

/**
 * Anmeldung dieses Geräts: `undefined`, solange sie noch gelesen wird; `'offline'`, wenn eine gespeicherte Anmeldung
 * ohne Netz nicht erneuert werden kann. Sie gilt dann weiter, man ist nicht abgemeldet (Befund der unabhängigen Prüfung).
 */
type SessionState = Session | null | undefined | 'offline';

/** Liest die Anmeldung dieses Geräts und hält sie aktuell; wertet zuerst einen Link aus der Mail aus. */
function useSession(): { session: SessionState; linkError: string | null } {
  const [session, setSession] = useState<SessionState>(undefined);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Bis der Link ausgewertet ist, zählt keine Meldung; sonst blitzte kurz das Mail-Feld auf.
    let linkHandled = false;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!active || !linkHandled) return;
      setSession(next);
      if (next) setLinkError(null);
    });
    void consumeSignInLink().then(async (error) => {
      const { data: current, error: sessionError } = await supabase.auth.getSession();
      linkHandled = true;
      if (!active) return;
      if (isAuthRetryableFetchError(sessionError)) {
        setSession('offline');
        return;
      }
      // Ist das Gerät schon angemeldet, stört ein alter Link nicht weiter.
      if (!current.session) setLinkError(error);
      setSession(current.session);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { session, linkError };
}

/** Ohne Anmeldung: Mail-Adresse eingeben oder, wenn schon ein Code unterwegs ist, den Code. */
function SignedOut({ notice }: { notice: string | null }) {
  const [pending, setPending] = useState<PendingSignIn | null>(loadPendingSignIn);

  if (pending) {
    return (
      <CodePage
        pending={pending}
        notice={notice}
        onResent={setPending}
        onOtherEmail={() => {
          forgetPendingSignIn();
          setPending(null);
        }}
      />
    );
  }
  return <SignInPage notice={notice} onSent={setPending} />;
}

type NameState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'loaded'; name: string | null };

/** Angemeldet: beim ersten Mal nach dem Namen fragen (auch nach einem Neustart, S17), sonst die Startseite. */
function SignedIn({ userId }: { userId: string }) {
  const [state, setState] = useState<NameState>({ status: 'loading' });
  const [editing, setEditing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void loadDisplayName(userId).then(({ name, error }) => {
      if (active) setState(error ? { status: 'error', message: error } : { status: 'loaded', name });
    });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  if (state.status === 'loading') return <main className="page" aria-busy="true" />;
  if (state.status === 'error') {
    return (
      <main className="page">
        <h1>Bingo</h1>
        <p className="message" role="alert">{state.message}</p>
        <button type="button" onClick={() => setAttempt((count) => count + 1)}>
          Nochmal versuchen
        </button>
      </main>
    );
  }
  const saved = (name: string) => {
    setState({ status: 'loaded', name });
    setEditing(false);
  };
  if (state.name === null) return <NamePage userId={userId} initialName="" onSaved={saved} />;
  if (editing) {
    return <NamePage userId={userId} initialName={state.name} onSaved={saved} onCancel={() => setEditing(false)} />;
  }
  return <HomePage name={state.name} onChangeName={() => setEditing(true)} onSignOut={() => void signOutThisDevice()} />;
}

/** Die App: je nach Anmeldung die Startseite mit Mail-Feld oder die eigene Startseite (Issue #3). */
export function App() {
  const { session, linkError } = useSession();
  if (session === undefined) return <main className="page" aria-busy="true" />;
  if (session === 'offline') {
    return (
      <main className="page">
        <h1>Bingo</h1>
        <p className="message" role="alert">{MESSAGES.offline}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Nochmal versuchen
        </button>
      </main>
    );
  }
  if (session === null) return <SignedOut notice={linkError} />;
  // Der Schlüssel sorgt dafür, dass ein anderes Konto nie den Namen des vorigen sieht.
  return <SignedIn key={session.user.id} userId={session.user.id} />;
}
