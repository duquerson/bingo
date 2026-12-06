import { useRef, useState } from 'react';
import {
  PLAYER_MESSAGES,
  confirmRemoveText,
  leaveGame,
  readmitPlayer,
  removePlayer,
  type ListedPlayer,
} from '../lib/players';
import { Eyebrow } from './Layout';

type Props = {
  gameId: string;
  /** Mitspieler und, nur beim Ersteller, Entfernte; so geladen wie das Spiel. */
  initialPlayers: ListedPlayer[];
  userId: string;
  creatorId: string;
  /** Nach dem Spielende kann niemand mehr entfernt werden oder austreten (V12). */
  ended: boolean;
  onLeft: () => void;
  /** Nach dem Start öffnet ein Tipp auf einen anderen Namen dessen Brett (#6, S7); davor `null`. */
  onShowBoard: ((player: ListedPlayer) => void) | null;
};

/**
 * Hält die Liste und führt Entfernen, Wieder zulassen und Austreten aus. Was die Datenbank ablehnt (z. B. ohne Netz,
 * G5), ändert die Liste nicht und kommt als Meldung.
 */
function usePlayerActions(gameId: string, initialPlayers: ListedPlayer[], onLeft: () => void) {
  const [players, setPlayers] = useState(initialPlayers);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Ein zweiter Tipp kommt an, bevor der Knopf gesperrt ist; die Sperre greift sofort.
  const inFlight = useRef(false);

  /** Führt eine Änderung aus; `action` liefert die Meldung oder `null`, dann folgt `onSuccess`. */
  async function act(action: () => Promise<string | null>, onSuccess: () => void = () => undefined) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const error = await action();
    inFlight.current = false;
    setBusy(false);
    if (error) setMessage(error);
    else onSuccess();
  }

  const without = (player: ListedPlayer) => (current: ListedPlayer[]) =>
    current.filter((other) => other.userId !== player.userId);

  return {
    players,
    message,
    busy,
    remove(player: ListedPlayer) {
      if (!window.confirm(confirmRemoveText(player.name))) return;
      void act(async () => {
        const { error, alreadyGone } = await removePlayer(gameId, player.userId);
        // Schon selbst ausgetreten: nur aus der Liste nehmen, nicht unter „Entfernt“ (Prüfung, B2).
        if (alreadyGone) setPlayers(without(player));
        else if (!error) setPlayers((current) => [...without(player)(current), { ...player, removed: true }]);
        return error;
      });
    },
    readmit(player: ListedPlayer) {
      void act(
        () => readmitPlayer(gameId, player.userId),
        () => setPlayers(without(player)),
      );
    },
    leave() {
      if (!window.confirm(PLAYER_MESSAGES.confirmLeave)) return;
      void act(() => leaveGame(gameId), onLeft);
    },
  };
}

type ListProps = {
  label: 'Mitspieler' | 'Entfernt';
  players: ListedPlayer[];
  /** Knopf je Person, z. B. „Entfernen“; ohne `action` nur die Namen. */
  action?: { text: string; spoken: (name: string) => string; allowed: (player: ListedPlayer) => boolean };
  busy: boolean;
  onAction: (player: ListedPlayer) => void;
  /** Wessen Name sich antippen lässt, um sein Brett zu sehen (#6, S7); ohne nur Text. */
  onName?: { allowed: (player: ListedPlayer) => boolean; open: (player: ListedPlayer) => void };
};

/** Eine Liste mit Namen und, wo erlaubt, einem Knopf je Person; vorgelesen z. B. „Ben entfernen“. */
function PlayerList({ label, players, action, busy, onAction, onName }: ListProps) {
  return (
    <ul className="player-list" aria-label={label}>
      {players.map((player) => (
        <li key={player.userId}>
          {onName?.allowed(player) ? (
            <button type="button" className="player-name player-board-link" onClick={() => onName.open(player)}>
              {player.name}
            </button>
          ) : (
            <span className="player-name">{player.name}</span>
          )}
          {action?.allowed(player) && (
            <button
              type="button"
              className="outline"
              disabled={busy}
              aria-label={action.spoken(player.name)}
              onClick={() => onAction(player)}
            >
              {action.text}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Abschnitt „Mitspieler“ (Issue #37): Alle sehen die Anzeigenamen; der Ersteller entfernt mit Rückfrage und lässt unter
 * „Entfernt“ wieder zu, die übrigen treten mit Rückfrage aus. Nach dem Spielende nur noch die Namen. Nach dem Start
 * öffnet ein Tipp auf einen anderen Namen dessen Brett (#6).
 */
export function PlayersSection({ gameId, initialPlayers, userId, creatorId, ended, onLeft, onShowBoard }: Props) {
  const { players, message, busy, remove, readmit, leave } = usePlayerActions(gameId, initialPlayers, onLeft);
  const manage = userId === creatorId && !ended;
  const removed = players.filter((player) => player.removed);
  const removeAction = {
    text: 'Entfernen',
    spoken: (name: string) => `${name} entfernen`,
    // Der Ersteller kann sich nicht selbst entfernen (V9).
    allowed: (player: ListedPlayer) => player.userId !== creatorId,
  };
  const readmitAction = {
    text: 'Wieder zulassen',
    spoken: (name: string) => `${name} wieder zulassen`,
    allowed: () => true,
  };
  return (
    <>
      <Eyebrow>Mitspieler</Eyebrow>
      <section className="card">
        <PlayerList
          label="Mitspieler"
          players={players.filter((player) => !player.removed)}
          action={manage ? removeAction : undefined}
          busy={busy}
          onAction={remove}
          onName={onShowBoard ? { allowed: (player) => player.userId !== userId, open: onShowBoard } : undefined}
        />
        {removed.length > 0 && (
          <>
            <h2 className="player-list-heading">Entfernt</h2>
            <PlayerList
              label="Entfernt"
              players={removed}
              action={manage ? readmitAction : undefined}
              busy={busy}
              onAction={readmit}
            />
          </>
        )}
        {message && (
          <p className="message" role="alert">
            {message}
          </p>
        )}
      </section>
      {userId !== creatorId && !ended && (
        <button type="button" className="danger leave" disabled={busy} onClick={leave}>
          Austreten
        </button>
      )}
    </>
  );
}
