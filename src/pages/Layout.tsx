import type { ReactNode } from 'react';
import { LegalLinks } from './LegalLinks';

/** Der Name der App (NFA-05); im Browser-Titel und unter dem Symbol steht er in index.html und im Manifest. */
export const APP_NAME = 'Pisten-Bingo';

/** Bergkette als unterer Abschluss der blauvioletten Seiten (Issue #38); nur Schmuck, deshalb für Vorleser verborgen. */
function Mountains() {
  return (
    <svg className="mountains" data-testid="bergkette" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      <path className="mountains-back" d="M0 80 L0 46 L52 18 L96 40 L150 6 L214 44 L262 22 L318 50 L360 28 L400 44 L400 80 Z" />
      <path className="mountains-front" d="M0 80 L0 62 L64 36 L118 58 L182 26 L246 60 L300 40 L352 62 L400 50 L400 80 Z" />
    </svg>
  );
}

type BrandProps = {
  children?: ReactNode;
  /**
   * Ob „Pisten-Bingo“ die Überschrift der Seite ist. Auf der Namensseite ist die Frage die Überschrift; dort steht der
   * Name nur als Schriftzug.
   */
  titleIsHeading?: boolean;
  /** Fußzeile mit Impressum und Datenschutz (#26), nur auf den Seiten, die das Issue #26 nennt. */
  withLegalLinks?: boolean;
  busy?: boolean;
};

/**
 * Blauviolette Seite (Startseite, Anmeldung, Meldungen beim Start): Logo, „Pisten-Bingo“ in Anton, darunter der Inhalt
 * auf einer Karte und die Bergkette als Abschluss. Das Logo ist eine einzige Datei,
 * die beim Austausch ersetzt wird (docs/gestaltung.md, „Logo“).
 */
export function BrandScreen({ children, titleIsHeading = true, withLegalLinks = false, busy = false }: BrandProps) {
  const Title = titleIsHeading ? 'h1' : 'p';
  return (
    <>
      <main className="screen-brand" aria-busy={busy || undefined}>
        {!busy && (
          <>
            <div className="brand-head">
              <img className="logo" src="/logo.svg" alt="SC Piste & Prosecco" />
              <Title className="brand-title">{APP_NAME}</Title>
            </div>
            <div className="brand-body">
              <div className="card">{children}</div>
            </div>
          </>
        )}
        <Mountains />
      </main>
      {withLegalLinks && <LegalLinks />}
    </>
  );
}

/** Arbeitsbildschirm: blauvioletter Kopf mit dem Namen der App, darunter der Inhalt auf hellem Grund (Issue #38). */
export function WorkScreen({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <p className="topbar-title">{APP_NAME}</p>
      </header>
      <main className="screen-work">{children}</main>
      <LegalLinks />
    </>
  );
}

/** Kleine, gesperrte Großbuchstaben über einem Abschnitt, auf Wunsch mit nummeriertem Kreis davor. */
export function Eyebrow({ step, children }: { step?: number; children: ReactNode }) {
  return (
    <p className="eyebrow">
      {step !== undefined && (
        <span className="step" aria-hidden="true">
          {step}
        </span>
      )}
      {children}
    </p>
  );
}
