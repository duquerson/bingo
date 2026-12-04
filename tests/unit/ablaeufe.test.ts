// Bausteine der Abläufe auf GitHub (Issue #29): aktuelle Fassungen, damit GitHub sie nicht kurz vor oder
// im Urlaub abschaltet, und Bausteine mit Zugangsschlüsseln fest über die Commit-Kennung (docs/entscheidungen.md).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const folder = new URL('../../.github/workflows/', import.meta.url);
const workflows = readdirSync(folder)
  .filter((name) => name.endsWith('.yml'))
  .map((name) => ({ name, text: readFileSync(new URL(name, folder), 'utf8') }));

/**
 * Erste Hauptversion je Baustein, die mit Node.js 24 läuft (Stand 04.12.2026). Ein neuer Baustein muss hier
 * eingetragen werden, damit jemand bewusst prüft, mit welcher Node.js-Fassung er läuft.
 */
const firstNode24Major: Record<string, number> = {
  'actions/checkout': 5,
  'actions/setup-node': 5,
  'actions/upload-artifact': 6,
  'cloudflare/wrangler-action': 4,
};

type Step = { workflow: string; action: string; ref: string; comment: string; text: string };

/** Alle Schritte mit `uses:` aus allen Abläufen, je mit ihrem ganzen Text (für die Frage nach Schlüsseln). */
function actionSteps(): Step[] {
  const steps: Step[] = [];
  for (const { name, text } of workflows) {
    for (const block of text.split(/\n(?=\s*- )/)) {
      const [, action, ref, comment = ''] = /uses:\s*([^@\s]+)@(\S+)\s*(?:#\s*(.*))?/.exec(block) ?? [];
      if (action && ref) steps.push({ workflow: name, action, ref, comment, text: block });
    }
  }
  return steps;
}

/** Hauptversion aus `v7` oder `v4.1.3`; bei einer Commit-Kennung aus dem Kommentar dahinter, sonst 0. */
function majorVersion(step: Step) {
  const version = /^[0-9a-f]{40}$/.test(step.ref) ? step.comment : step.ref;
  return Number(/^v(\d+)/.exec(version.trim())?.[1] ?? 0);
}

describe('Bausteine der Abläufe', () => {
  it('es gibt Bausteine zu prüfen', () => {
    expect(actionSteps().length).toBeGreaterThan(0);
  });

  it('alle Bausteine laufen mit Node.js 24, nicht mehr mit dem abgekündigten Node.js 20', () => {
    for (const step of actionSteps()) {
      expect(Object.keys(firstNode24Major), `${step.workflow}: ${step.action} ist bekannt`).toContain(step.action);
      expect(majorVersion(step), `${step.workflow}: ${step.action}@${step.ref}`).toBeGreaterThanOrEqual(
        firstNode24Major[step.action] ?? Infinity,
      );
    }
  });

  it('Bausteine, die Zugangsschlüssel bekommen, sind fest über die volle Commit-Kennung angegeben', () => {
    const withSecrets = actionSteps().filter((step) => step.text.includes('secrets.'));
    expect(withSecrets.length).toBeGreaterThan(0);
    for (const step of withSecrets) {
      expect(step.ref, `${step.workflow}: ${step.action}`).toMatch(/^[0-9a-f]{40}$/);
    }
  });
});
