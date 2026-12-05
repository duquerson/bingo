import { useEffect, useState } from 'react';
import { listGames } from '../lib/games';
import { sortGames, summaryLine, type Game } from '../lib/gameRules';
import { Eyebrow, WorkScreen } from './Layout';

type Props = {
  name: string;
  userId: string;
  onNewGame: () => void;
  onJoinGame: () => void;
  onOpenGame: (id: string) => void;
  onChangeName: () => void;
  onSignOut: () => void;
};

type GamesState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'loaded'; games: Game[] };

/** Lädt die Spiele, in denen man mitspielt; `retry` lädt nach einer Meldung neu. */
function useMyGames(): { state: GamesState; retry: () => void } {
  const [state, setState] = useState<GamesState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void listGames().then(({ games, error }) => {
      if (active) setState(error ? { status: 'error', message: error } : { status: 'loaded', games });
    });
    return () => {
      active = false;
    };
  }, [attempt]);
  return {
    state,
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((count) => count + 1);
    },
  };
}

/** Liste „Meine Spiele“ (Issue #32): Titel und eine Zeile mit Zustand, Größe und „Du leitest“, sortiert nach A8. */
function GameList({ games, userId, onOpenGame }: { games: Game[]; userId: string; onOpenGame: (id: string) => void }) {
  const now = new Date();
  if (games.length === 0) {
    return (
      <section className="card">
        <p>Noch keine Spiele. Leg eins an oder lass dich einladen.</p>
      </section>
    );
  }
  return (
    <ul className="game-list">
      {sortGames(games, now).map((game) => (
        <li key={game.id}>
          <button type="button" className="game-entry" onClick={() => onOpenGame(game.id)}>
            <span className="game-title">{game.title}</span>
            <span className="game-summary">{summaryLine(game, userId, now)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Startseite nach der Anmeldung (Issue #3, Bildschirm 4) mit „Meine Spiele“ (Issue #32), als Arbeitsbildschirm (#38);
 * „Spiel beitreten“ neben „Neues Spiel“ (Issue #36).
 */
export function HomePage({ name, userId, onNewGame, onJoinGame, onOpenGame, onChangeName, onSignOut }: Props) {
  const { state, retry } = useMyGames();
  return (
    <WorkScreen>
      <h1>Hallo {name}</h1>
      <Eyebrow>Meine Spiele</Eyebrow>
      <div className="home-actions">
        <button type="button" onClick={onNewGame}>
          Neues Spiel
        </button>
        <button type="button" className="outline" onClick={onJoinGame}>
          Spiel beitreten
        </button>
      </div>
      {state.status === 'loading' && <div className="card" aria-busy="true" />}
      {state.status === 'error' && (
        <section className="card">
          <p className="message" role="alert">
            {state.message}
          </p>
          <button type="button" onClick={retry}>
            Nochmal versuchen
          </button>
        </section>
      )}
      {state.status === 'loaded' && <GameList games={state.games} userId={userId} onOpenGame={onOpenGame} />}
      <button type="button" className="secondary" onClick={onChangeName}>
        Name ändern
      </button>
      <button type="button" className="secondary" onClick={onSignOut}>
        Abmelden
      </button>
    </WorkScreen>
  );
}
