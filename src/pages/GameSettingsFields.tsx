import {
  BOARD_SIZES,
  PROOF_TYPE_LABELS,
  canHaveFreeCell,
  tasksNeeded,
  toggleProofType,
  type GameSettings,
  type ProofType,
} from '../lib/gameRules';

/** Welches Feld eine Meldung betrifft; sie steht dann direkt darunter, damit man sie auf dem iPhone sieht. */
export type FieldMessage = { field: 'title' | 'settings' | 'endsOn'; text: string } | null;

type Props = {
  settings: GameSettings;
  /** Größe, Freifeld, Schalter und Voreinstellung; Titel und Enddatum getrennt, weil sie nach dem Start offen bleiben. */
  editable: { settings: boolean; titleAndEndDate: boolean };
  message: FieldMessage;
  /** Jede Änderung außer am Titel, z. B. `{ size: 4, freeCell: false }`. */
  onChange: (change: Partial<GameSettings>) => void;
  onTitleInput: (title: string) => void;
  /** Der Titel ist fertig getippt: Feld verlassen oder Eingabetaste. */
  onTitleDone: () => void;
  /** Frühester erlaubter Tag für das Enddatum (morgen), als `JJJJ-MM-TT`. */
  minEndDate: string;
  /** Kleine Brettvorschau unter der Größe; bei einem bestehenden Spiel steht stattdessen das Brett selbst darüber (#33). */
  showBoardPreview?: boolean;
};

function Alert({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="message" role="alert">
      {text}
    </p>
  );
}

/** Kleine Vorschau des Bretts beim Anlegen: zeigt die Größe und „Frei“ in der Mitte (Szenario A3). */
export function BoardPreview({ size, freeCell }: { size: number; freeCell: boolean }) {
  const middle = Math.floor((size * size) / 2);
  return (
    <div className="board-preview">
      <div className="board-grid" data-testid="brett" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {Array.from({ length: size * size }, (_, index) => (
          <span key={index} data-cell className={freeCell && index === middle ? 'free' : undefined}>
            {freeCell && index === middle ? 'Frei' : ''}
          </span>
        ))}
      </div>
      <p>Nötig sind {tasksNeeded(size, freeCell)} Aufgaben.</p>
    </div>
  );
}

function Switch(props: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <input
        type="checkbox"
        role="switch"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      <span>{props.label}</span>
    </label>
  );
}

/** Titel und Enddatum; beide bleiben nach dem Start änderbar. */
function TitleField({ settings, editable, message, onTitleInput, onTitleDone }: Props) {
  return (
    <>
      <label htmlFor="game-title">Titel</label>
      <input
        id="game-title"
        value={settings.title}
        disabled={!editable.titleAndEndDate}
        autoCapitalize="sentences"
        enterKeyHint="done"
        aria-describedby={message?.field === 'title' ? 'title-message' : undefined}
        onChange={(event) => onTitleInput(event.target.value)}
        onBlur={onTitleDone}
      />
      {message?.field === 'title' && <Alert id="title-message" text={message.text} />}
    </>
  );
}

function EndDateField({ settings, editable, message, onChange, minEndDate }: Props) {
  return (
    <>
      <label htmlFor="game-ends-on">Enddatum (freiwillig)</label>
      <input
        id="game-ends-on"
        type="date"
        min={minEndDate}
        value={settings.endsOn ?? ''}
        disabled={!editable.titleAndEndDate}
        aria-describedby={message?.field === 'endsOn' ? 'ends-on-message' : undefined}
        onChange={(event) => onChange({ endsOn: event.target.value || null })}
      />
      {message?.field === 'endsOn' && <Alert id="ends-on-message" text={message.text} />}
      {editable.titleAndEndDate && settings.endsOn !== null && (
        <button type="button" className="secondary" onClick={() => onChange({ endsOn: null })}>
          Enddatum entfernen
        </button>
      )}
    </>
  );
}

/** Größe, Freifeld, die beiden Schalter und die Voreinstellung für den Nachweis; nach dem Start gesperrt. */
function BoardFields({ settings, editable, message, onChange, showBoardPreview = true }: Props) {
  const locked = !editable.settings;
  return (
    <>
      <label htmlFor="game-size">Größe</label>
      <select
        id="game-size"
        value={settings.size}
        disabled={locked}
        onChange={(event) => {
          const size = Number(event.target.value);
          // Bei gerader Größe geht das Freifeld im selben Schritt aus (Szenario G1).
          onChange(canHaveFreeCell(size) ? { size } : { size, freeCell: false });
        }}
      >
        {BOARD_SIZES.map((size) => (
          <option key={size} value={size}>{`${size}×${size}`}</option>
        ))}
      </select>
      {showBoardPreview && <BoardPreview size={settings.size} freeCell={settings.freeCell} />}
      <Switch
        label="Freifeld in der Mitte"
        checked={settings.freeCell}
        disabled={locked || !canHaveFreeCell(settings.size)}
        onChange={(freeCell) => onChange({ freeCell })}
      />
      <Switch
        label="Jeder bekommt eine eigene Anordnung"
        checked={settings.shufflePerPlayer}
        disabled={locked}
        onChange={(shufflePerPlayer) => onChange({ shufflePerPlayer })}
      />
      <Switch
        label="Mitspieler sehen die Aufgaben schon vor dem Start"
        checked={settings.tasksVisibleBeforeStart}
        disabled={locked}
        onChange={(tasksVisibleBeforeStart) => onChange({ tasksVisibleBeforeStart })}
      />
      <fieldset className="proof-types" disabled={locked}>
        <legend>Nachweis für neue Felder</legend>
        {(Object.entries(PROOF_TYPE_LABELS) as [ProofType, string][]).map(([type, label]) => (
          <label key={type} className="switch">
            <input
              type="checkbox"
              checked={settings.defaultProofTypes.includes(type)}
              onChange={(event) =>
                onChange({ defaultProofTypes: toggleProofType(settings.defaultProofTypes, type, event.target.checked) })
              }
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {message?.field === 'settings' && <Alert id="settings-message" text={message.text} />}
    </>
  );
}

/** Alle Einstellungen eines Spiels mit den Bezeichnungen aus dem Issue #32; für „Neues Spiel“ und ein bestehendes. */
export function GameSettingsFields(props: Props) {
  return (
    <>
      <TitleField {...props} />
      <BoardFields {...props} />
      <EndDateField {...props} />
    </>
  );
}
