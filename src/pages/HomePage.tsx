import { Eyebrow, WorkScreen } from './Layout';

type Props = { name: string; onChangeName: () => void; onSignOut: () => void };

/** Startseite nach der Anmeldung (Issue #3, Bildschirm 4), als erster Arbeitsbildschirm (#38); die Spiele kommen mit #32. */
export function HomePage({ name, onChangeName, onSignOut }: Props) {
  return (
    <WorkScreen>
      <h1>Hallo {name}</h1>
      <Eyebrow>Deine Spiele</Eyebrow>
      <section className="card">
        <p>Hier erscheinen bald deine Spiele.</p>
      </section>
      <button type="button" className="secondary" onClick={onChangeName}>
        Name ändern
      </button>
      <button type="button" className="secondary" onClick={onSignOut}>
        Abmelden
      </button>
    </WorkScreen>
  );
}
