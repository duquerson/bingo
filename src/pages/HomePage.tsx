import { LegalLinks } from './LegalLinks';

type Props = { name: string; onChangeName: () => void; onSignOut: () => void };

/** Startseite nach der Anmeldung (Issue #3, Bildschirm 4); die Spiele kommen mit #4. */
export function HomePage({ name, onChangeName, onSignOut }: Props) {
  return (
    <>
      <main className="page">
        <h1>Hallo {name}</h1>
        <p>Hier erscheinen bald deine Spiele.</p>
        <button type="button" className="secondary" onClick={onChangeName}>
          Name ändern
        </button>
        <button type="button" className="secondary" onClick={onSignOut}>
          Abmelden
        </button>
      </main>
      <LegalLinks />
    </>
  );
}
