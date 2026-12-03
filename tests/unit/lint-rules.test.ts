// Unterdrückungen von Linter-Regeln nur mit Begründung (CONTRIBUTING.md, Abschnitt 2).
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

async function ruleIds(code: string) {
  const [result] = await new ESLint().lintText(code, { filePath: 'src/probe.ts' });
  return result?.messages.map((message) => message.ruleId) ?? [];
}

describe('Linter', () => {
  it('lehnt eine abgeschaltete Regel ohne Begründung ab', async () => {
    const ids = await ruleIds('// eslint-disable-next-line no-console\nconsole.log(1);\n');
    expect(ids).toContain('@eslint-community/eslint-comments/require-description');
  });

  it('erlaubt eine abgeschaltete Regel mit Begründung', async () => {
    const ids = await ruleIds('// eslint-disable-next-line no-console -- Probe für den Test\nconsole.log(1);\n');
    expect(ids).toEqual([]);
  });

  it('verbietet console.log im App-Code', async () => {
    expect(await ruleIds('console.log(1);\n')).toContain('no-console');
  });
});
