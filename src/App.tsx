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
import { loadPendingInvite, storePendingInvite, takeInviteFromAddress } from './lib/invites';
import { supabase } from './lib/supabase';
import { CodePage } from './pages/CodePage';
import { GamePage } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { InvitePage, SignedOutInvitePage } from './pages/InvitePage';
import { JoinPage } from './pages/JoinPage';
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

/**
 * Ohne Anmeldung: Mail-Adresse eingeben oder, wenn schon ein Code unterwegs ist, den Code. Kam man über einen
 * Einladungslink, steht davor die Einladungsseite ohne Titel und Namen (Issue #36, E3).
 */
function SignedOut({ notice }: { notice: string | null }) {
  const [pending, setPending] = useState<PendingSignIn | null>(loadPendingSignIn);
  const [invited, setInvited] = useState(() => loadPendingInvite() !== null);

  if (invited && !pending) return <SignedOutInvitePage onSignIn={() => setInvited(false)} />;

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
 * „Meine Spiele“, außer eine Einladung ist noch offen (Issue #36). Die Namensseite weiß, wohin es danach zurückgeht.
 */
type View =
  | { page: 'home' }
  | { page: 'name'; returnTo: View }
  | { page: 'new-game' }
  | { page: 'game'; gameId: string }
  | { page: 'join'; code: string }
  | { page: 'invite'; code: string; from: 'link' | 'join' };

/** Erste Seite nach der Anmeldung: eine über einen Link geöffnete Einladung (E3), sonst „Meine Spiele“. */
function firstView(): View {
  const code = loadPendingInvite();
  return code ? { page: 'invite', code, from: 'link' } : { page: 'home' };
}

/** Hält die offene Seite; wer eine Einladung verlässt (nicht nur kurz zum Namen), braucht sie nicht mehr. */
function useView() {
  const [view, setView] = useState<View>(firstView);
  const go = (next: View) => {
    if (next.page !== 'invite' && next.page !== 'name') storePendingInvite(null);
    setView(next);
  };
  return { view, go };
}

/** Einladungsseite und Codeeingabe (Issue #36). */
function InviteViews({ view, name, go }: { view: Extract<View, { page: 'join' | 'invite' }>; name: string; go: (next: View) => void }) {
  if (view.page === 'join') {
    return (
      <JoinPage
        initialCode={view.code}
        onFound={(code) => go({ page: 'invite', code, from: 'join' })}
        onBack={() => go({ page: 'home' })}
      />
    );
  }
  return (
    <InvitePage
      key={view.code}
      code={view.code}
      name={name}
      onOpenGame={(gameId) => go({ page: 'game', gameId })}
      onChangeName={() => go({ page: 'name', returnTo: view })}
      onBack={() => go(view.from === 'join' ? { page: 'join', code: view.code } : { page: 'home' })}
    />
  );
}

/** Angemeldet: beim ersten Mal nach dem Namen fragen (auch nach einem Neustart, S17), sonst die Startseite. */
function SignedIn({ userId }: { userId: string }) {
  const [state, setState] = useState<NameState>({ status: 'loading' });
  const { view, go } = useView();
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
  const home = () => go({ page: 'home' });
  const named = (name: string) => setState({ status: 'loaded', name });
  // Beim ersten Mal geht es danach weiter, wohin man wollte, z. B. zur Einladung (E3).
  if (state.name === null) return <NamePage userId={userId} initialName="" onSaved={named} />;
  switch (view.page) {
    case 'name':
      return (
        <NamePage
          userId={userId}
          initialName={state.name}
          onSaved={(name) => {
            named(name);
            go(view.returnTo);
          }}
          onCancel={() => go(view.returnTo)}
        />
      );
    case 'new-game':
      return <NewGamePage onBack={home} onCreated={(game) => go({ page: 'game', gameId: game.id })} />;
    case 'game':
      return <GamePage gameId={view.gameId} userId={userId} onBack={home} onDeleted={home} />;
    case 'join':
    case 'invite':
      return <InviteViews view={view} name={state.name} go={go} />;
    default:
      return (
        <HomePage
          name={state.name}
          userId={userId}
          onNewGame={() => go({ page: 'new-game' })}
          onJoinGame={() => go({ page: 'join', code: '' })}
          onOpenGame={(gameId) => go({ page: 'game', gameId })}
          onChangeName={() => go({ page: 'name', returnTo: { page: 'home' } })}
          onSignOut={() => void signOutThisDevice()}
        />
      );
  }
}

/** Die App: je nach Anmeldung die Startseite mit Mail-Feld oder die eigene Startseite (Issue #3), dazu Einladungen (#36). */
export function App() {
  // Vor allem anderen, damit die Einladung auch die Anmeldung übersteht (E3).
  useState(takeInviteFromAddress);
  const { session, linkError } = useSession();
  if (session === undefined) return <BrandScreen busy />;
  if (session === 'offline') return <StartProblem message={MESSAGES.offline} onRetry={() => window.location.reload()} />;
  if (session === null) return <SignedOut notice={linkError} />;
  // Der Schlüssel sorgt dafür, dass ein anderes Konto nie den Namen des vorigen sieht.
  return <SignedIn key={session.user.id} userId={session.user.id} />;
}
