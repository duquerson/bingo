import type { ReactNode } from 'react';
import { proofLabel } from '../lib/boardRules';
import type { ProofType } from '../lib/gameRules';

// Kleine Zeichen je verlangtem Nachweis (Issue #33). Selbst gezeichnet und mit der App ausgeliefert, nicht von einem
// fremden Server (CONTRIBUTING.md, Abschnitt 5). Wie sie genau aussehen, entscheidet Sebastian in der Vorschau.
const ICONS: Record<Exclude<ProofType, 'none'>, ReactNode> = {
  // Kamera
  photo: (
    <>
      <path d="M3 8h4l2-3h6l2 3h4v11H3z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  // Filmkamera
  video: (
    <>
      <rect x="2" y="6" width="13" height="12" rx="2" />
      <path d="M15 10l7-4v12l-7-4z" />
    </>
  ),
  // Person mit Haken: ein anderer Mitspieler bestätigt
  confirmation: (
    <>
      <circle cx="9" cy="7" r="3.5" />
      <path d="M2 21c0-4 3-7 7-7s5 2 6 3" />
      <path d="M15 17l3 3 5-6" />
    </>
  ),
};

const ORDER = ['photo', 'video', 'confirmation'] as const;

/**
 * Die Zeichen für die Nachweise eines Felds, immer in der Reihenfolge Foto, Video, Bestätigung; bei „Keiner“ nichts.
 * Vorgelesen wird der Nachweis in Worten, z. B. „Nachweis: Foto oder Bestätigung“.
 */
export function ProofIcons({ types }: { types: ProofType[] }) {
  const shown = ORDER.filter((type) => types.includes(type));
  if (shown.length === 0) return null;
  return (
    <span className="proof-icons" role="img" aria-label={proofLabel(types)}>
      {shown.map((type) => (
        <svg key={type} viewBox="0 0 24 24" aria-hidden="true">
          {ICONS[type]}
        </svg>
      ))}
    </span>
  );
}
