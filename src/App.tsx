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
import { GamePage } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { BrandScreen } from './pages/Layout';
import { NamePage } from './pages/NamePage';
import { NewGamePage } from './pages/NewGamePage';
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

/** Meldung, wenn beim Start etwas nicht geladen werden konnte, mit „Nochmal versuchen“; blauviolett wie die Startseite. */
function StartProblem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <BrandScreen>
      <p className="message" role="alert">
        {message}
      </p>
      <button type="button" onClick={onRetry}>
        Nochmal versuchen
      </button>
    </BrandScreen>
  );
}

type NameState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'loaded'; name: string | null };

/**
 * Welche Seite nach der Anmeldung offen ist. Bewusst ohne eigene Adressen: Nach dem Neuladen steht man wieder auf
 * „Meine Spiele“; Adressen braucht es erst für den Einladungslink (#36).
 */
type View = { page: 'home' } | { page: 'name' } | { page: 'new-game' } | { page: 'game'; gameId: string };

/** Angemeldet: beim ersten Mal nach dem Namen fragen (auch nach einem Neustart, S17), sonst die Startseite. */
function SignedIn({ userId }: { userId: string }) {
  const [state, setState] = useState<NameState>({ status: 'loading' });
  const [view, setView] = useState<View>({ page: 'home' });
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

  if (state.status === 'loading') return <BrandScreen busy />;
  if (state.status === 'error') {
    return <StartProblem message={state.message} onRetry={() => setAttempt((count) => count + 1)} />;
  }
  const home = () => setView({ page: 'home' });
  const saved = (name: string) => {
    setState({ status: 'loaded', name });
    home();
  };
  if (state.name === null) return <NamePage userId={userId} initialName="" onSaved={saved} />;
  switch (view.page) {
    case 'name':
      return <NamePage userId={userId} initialName={state.name} onSaved={saved} onCancel={home} />;
    case 'new-game':
      return <NewGamePage onBack={home} onCreated={(game) => setView({ page: 'game', gameId: game.id })} />;
    case 'game':
      return <GamePage gameId={view.gameId} userId={userId} onBack={home} onDeleted={home} />;
    default:
      return (
        <HomePage
          name={state.name}
          userId={userId}
          onNewGame={() => setView({ page: 'new-game' })}
          onOpenGame={(gameId) => setView({ page: 'game', gameId })}
          onChangeName={() => setView({ page: 'name' })}
          onSignOut={() => void signOutThisDevice()}
        />
      );
  }
}

/** Die App: je nach Anmeldung die Startseite mit Mail-Feld oder die eigene Startseite (Issue #3). */
export function App() {
  const { session, linkError } = useSession();
  if (session === undefined) return <BrandScreen busy />;
  if (session === 'offline') return <StartProblem message={MESSAGES.offline} onRetry={() => window.location.reload()} />;
  if (session === null) return <SignedOut notice={linkError} />;
  // Der Schlüssel sorgt dafür, dass ein anderes Konto nie den Namen des vorigen sieht.
  return <SignedIn key={session.user.id} userId={session.user.id} />;
}
