import { useState } from 'react';
import { MESSAGES } from '../lib/auth';
import { INVITE_MESSAGES, inviteLink, shareText } from '../lib/inviteRules';
import { Eyebrow } from './Layout';

/**
 * „Mitspieler einladen“ im eigenen Spiel (Issue #36, E1): Code für die App, „Einladen“ öffnet das Teilen-Menü des
 * iPhones, „Link kopieren“ legt den Link in die Zwischenablage. Den Code lädt die Spielseite zusammen mit dem Spiel;
 * die Datenbank liefert ihn nur dem Ersteller. Ohne Teilen-Menü (z. B. Firefox am Rechner) bleibt „Link kopieren“.
 * Jede Aktion zeigt nur ihr eigenes Ergebnis (Prüfung, Befund 7).
 */
export function InviteCard({ code, title }: { code: string; title: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const link = inviteLink(window.location.origin, code);
  const canShare = typeof navigator.share === 'function';

  async function share() {
    setMessage(null);
    setNotice(null);
    try {
      await navigator.share({ text: shareText(title, link, code) });
    } catch (error) {
      // Schließt jemand das Teilen-Menü ohne zu teilen, ist das kein Fehler.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage(MESSAGES.failed);
    }
  }

  async function copy() {
    setMessage(null);
    setNotice(null);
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
      <section className="card">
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
