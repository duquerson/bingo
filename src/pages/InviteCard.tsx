import { useEffect, useState } from 'react';
import { MESSAGES } from '../lib/auth';
import { INVITE_MESSAGES, inviteLink, shareText } from '../lib/inviteRules';
import { loadInviteCode } from '../lib/invites';
import { Eyebrow } from './Layout';

/** Lädt den Code des Spiels; eine Meldung, wenn das nicht geht (z. B. ohne Netz). */
function useInviteCode(gameId: string) {
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadInviteCode(gameId).then((result) => {
      if (!active) return;
      setCode(result.code);
      setMessage(result.error);
    });
    return () => {
      active = false;
    };
  }, [gameId]);
  return { code, message, setMessage };
}

/**
 * „Mitspieler einladen“ im eigenen Spiel (Issue #36, E1): Code für die App, „Einladen“ öffnet das Teilen-Menü des
 * iPhones, „Link kopieren“ legt den Link in die Zwischenablage. Den Code liefert die Datenbank nur dem Ersteller.
 */
export function InviteCard({ gameId, title }: { gameId: string; title: string }) {
  const { code, message, setMessage } = useInviteCode(gameId);
  const [notice, setNotice] = useState<string | null>(null);

  const link = code ? inviteLink(window.location.origin, code) : '';
  // Ohne Teilen-Menü (z. B. Firefox am Rechner) bleibt „Link kopieren“.
  const canShare = typeof navigator.share === 'function';

  async function share() {
    if (!code) return;
    try {
      await navigator.share({ text: shareText(title, link, code) });
    } catch (error) {
      // Schließt jemand das Teilen-Menü ohne zu teilen, ist das kein Fehler.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage(MESSAGES.failed);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNotice(INVITE_MESSAGES.linkCopied);
    } catch {
      setMessage(MESSAGES.failed);
    }
  }

  return (
    <>
      <Eyebrow>Mitspieler einladen</Eyebrow>
      <section className="card" aria-busy={(!code && !message) || undefined}>
        {code && (
          <>
            <p>
              Code für die App: <span className="invite-code">{code}</span>
            </p>
            <div className="invite-actions">
              {canShare && (
                <button type="button" onClick={() => void share()}>
                  Einladen
                </button>
              )}
              <button type="button" className="outline" onClick={() => void copy()}>
                Link kopieren
              </button>
            </div>
          </>
        )}
        {notice && <p role="status">{notice}</p>}
        {message && (
          <p className="message" role="alert">
            {message}
          </p>
        )}
      </section>
    </>
  );
}
