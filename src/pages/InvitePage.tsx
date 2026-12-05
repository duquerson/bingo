import { useEffect, useRef, useState } from 'react';
import { MESSAGES } from '../lib/auth';
import { INVITE_MESSAGES, inviteLine, isCodeFormat, nameTakenText } from '../lib/inviteRules';
import { joinGame, previewInvite, type InvitePreview } from '../lib/invites';
import { BrandScreen, WorkScreen } from './Layout';

type OpenInvite = Extract<InvitePreview, { status: 'ok' }>;

type State =
  | { status: 'loading' }
  | { status: 'refused'; message: string; retry: boolean }
  | { status: 'open'; invite: OpenInvite; message: string | null; askName: boolean };

/** Meldungen, bei denen „Nochmal versuchen“ nichts ändert: Die Einladung gilt nicht oder das Spiel nimmt niemanden. */
const FINAL: string[] = Object.values(INVITE_MESSAGES);

type Props = {
  code: string;
  /** Eigener Anzeigename, für den Hinweis bei gleichem Namen (E6). */
  name: string;
  onOpenGame: (gameId: string) => void;
  onChangeName: () => void;
  onBack: () => void;
};

/** Lädt die Einladung; wer schon dabei ist, geht sofort ins Spiel (E7). */
function useInvite(code: string, onMember: (gameId: string) => void) {
  const [state, setState] = useState<State>(() =>
    isCodeFormat(code) ? { status: 'loading' } : { status: 'refused', message: INVITE_MESSAGES.invalid, retry: false },
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    // Ein Code in falscher Form kann nicht gelten; er geht nicht an die Datenbank und zählt nicht als Fehlversuch
    // (Prüfung, Befund 4).
    if (!isCodeFormat(code)) return;
    void previewInvite(code).then(({ preview, error }) => {
      if (!active) return;
      if (preview?.status === 'member') onMember(preview.gameId);
      else if (preview) setState({ status: 'open', invite: preview, message: null, askName: false });
      else setState({ status: 'refused', message: error ?? MESSAGES.failed, retry: !FINAL.includes(error ?? '') });
    });
    return () => {
      active = false;
    };
    // Nur bei einem anderen Code oder „Nochmal versuchen“ neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onMember ändert sich bei jedem Zeichnen, lädt aber nichts Neues
  }, [code, attempt]);
  return {
    state,
    setState,
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((count) => count + 1);
    },
  };
}

/**
 * Einladungsseite nach der Anmeldung (Issue #36, E2, E6, E7): wer einlädt, Titel, Größe und Enddatum, „Beitreten“ und
 * darunter der Code für die App. Ansehen allein macht nicht zum Mitspieler (V3).
 */
export function InvitePage({ code, name, onOpenGame, onChangeName, onBack }: Props) {
  const { state, setState, retry } = useInvite(code, onOpenGame);
  const [busy, setBusy] = useState(false);
  // Ein Doppeltipp kommt an, bevor der Knopf gesperrt ist; die Sperre greift sofort (G1).
  const inFlight = useRef(false);

  async function join(confirmedName: boolean) {
    if (state.status !== 'open' || inFlight.current) return;
    if (state.invite.nameTaken && !confirmedName) {
      setState({ ...state, askName: true });
      return;
    }
    inFlight.current = true;
    setBusy(true);
    const { gameId, error } = await joinGame(code);
    inFlight.current = false;
    setBusy(false);
    if (gameId) onOpenGame(gameId);
    else if (FINAL.includes(error ?? '')) setState({ status: 'refused', message: error ?? MESSAGES.failed, retry: false });
    else setState({ ...state, askName: false, message: error });
  }

  return (
    <WorkScreen>
      <button type="button" className="back" onClick={onBack}>
        Zurück
      </button>
      <h1>Einladung</h1>
      <section className="card" aria-busy={state.status === 'loading' || undefined}>
        {state.status === 'refused' && (
          <>
            <p className="message" role="alert">
              {state.message}
            </p>
            {state.retry && (
              <button type="button" onClick={retry}>
                Nochmal versuchen
              </button>
            )}
          </>
        )}
        {state.status === 'open' && (
          <OpenInviteContent state={state} code={code} name={name} busy={busy} onJoin={join} onChangeName={onChangeName} />
        )}
      </section>
    </WorkScreen>
  );
}

type OpenProps = {
  state: Extract<State, { status: 'open' }>;
  code: string;
  name: string;
  busy: boolean;
  onJoin: (confirmedName: boolean) => Promise<void>;
  onChangeName: () => void;
};

/** Inhalt einer gültigen Einladung: Zeile, „Beitreten“ und Code; bei gleichem Namen erst der Hinweis (E6). */
function OpenInviteContent({ state, code, name, busy, onJoin, onChangeName }: OpenProps) {
  if (state.askName) {
    return (
      <>
        <p>{nameTakenText(name)}</p>
        <div className="invite-actions">
          <button type="button" onClick={onChangeName}>
            Name ändern
          </button>
          <button type="button" className="outline" disabled={busy} onClick={() => void onJoin(true)}>
            So lassen
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      <p>{inviteLine(state.invite)}</p>
      {state.message && (
        <p className="message" role="alert">
          {state.message}
        </p>
      )}
      <button type="button" disabled={busy} onClick={() => void onJoin(false)}>
        Beitreten
      </button>
      <p className="invite-app-code">
        Code für die App: <span className="invite-code">{code}</span>
      </p>
    </>
  );
}

/** Einladungsseite ohne Anmeldung (E3, V2): bewusst ohne Titel und Namen; die Datenbank liefert sie ohnehin nicht. */
export function SignedOutInvitePage({ onSignIn }: { onSignIn: () => void }) {
  return (
    <BrandScreen>
      <p>{INVITE_MESSAGES.signedOut}</p>
      <button type="button" onClick={onSignIn}>
        Anmelden
      </button>
    </BrandScreen>
  );
}
