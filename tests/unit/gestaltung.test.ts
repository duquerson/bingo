// Erscheinungsbild im Vereinsstil und Name „Pisten-Bingo“ (Issue #38, NFA-05): was sich ohne Browser an den Dateien
// prüfen lässt. Aussehen im Browser, Lesbarkeit und Schrift: tests/e2e/gestaltung.spec.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** Alle Dateien unter src/, mit Pfad ab dem Repo. */
function sourceFiles(dir = 'src'): string[] {
  return readdirSync(new URL(`../../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sourceFiles(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
  );
}

/** Die Farben, die als benannte Werte (`--name: #xxxxxx;`) in src/index.css stehen, kleingeschrieben. */
function colorTokens(): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const match of file('src/index.css').matchAll(/^\s*(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/gm)) {
    tokens.set(match[1]!, match[2]!.toLowerCase());
  }
  return tokens;
}

const tokenValues = () => new Set(colorTokens().values());
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

// Die Farben stehen hier absichtlich noch einmal ausgeschrieben: Der Test prüft die App gegen den Text des Issues.
const ISSUE_COLORS = {
  blauviolett: '#616bf9',
  blauviolettKnopf: '#5560ee',
  nachtblau: '#1e2050',
  sonnengelb: '#f4c95d',
  lavendel: '#c9cbf5',
  fastWeiss: '#f5f6ff',
  karteDunkel: '#2c2f6b',
};

describe('Farben stehen an genau einer Stelle', () => {
  it('alle Farben aus dem Issue sind als benannte Werte in src/index.css hinterlegt', () => {
    for (const [name, color] of Object.entries(ISSUE_COLORS)) {
      expect(tokenValues().has(color), name).toBe(true);
    }
  });

  it('außerhalb dieser benannten Werte steht im Code der App keine Farbe', () => {
    for (const path of sourceFiles()) {
      const lines = file(path).split('\n');
      lines.forEach((line, index) => {
        const isToken = path === 'src/index.css' && /^\s*--[a-z0-9-]+:\s*#[0-9a-fA-F]{6}\s*;/.test(line);
        if (!isToken) {
          expect(line.match(HEX), `${path}:${index + 1}`).toBeNull();
          expect(line, `${path}:${index + 1}`).not.toMatch(/\brgba?\(/);
        }
      });
    }
  });

  it('Browser-Leiste, App-Beschreibung und App-Symbol nutzen dasselbe Blauviolett', () => {
    const manifest = JSON.parse(file('public/manifest.webmanifest')) as { theme_color: string; background_color: string };
    expect(manifest.theme_color.toLowerCase()).toBe(ISSUE_COLORS.blauviolett);
    expect(manifest.background_color.toLowerCase()).toBe(ISSUE_COLORS.blauviolett);
    expect(file('index.html')).toContain(`<meta name="theme-color" content="${ISSUE_COLORS.blauviolett}"`);
    expect(file('public/icon.svg').toLowerCase()).toContain(`fill="${ISSUE_COLORS.blauviolett}"`);
  });

  it('die Anmelde-Mail nutzt nur Farben aus src/index.css', () => {
    const colors = file('supabase/templates/anmelde-code.html').match(HEX) ?? [];
    for (const color of colors) expect(tokenValues().has(color.toLowerCase()), color).toBe(true);
  });
});

describe('S4 App-Symbol und Name auf dem Home-Bildschirm', () => {
  it('heißt „Pisten-Bingo“', () => {
    const manifest = JSON.parse(file('public/manifest.webmanifest')) as { name: string; short_name: string };
    expect(manifest.name).toBe('Pisten-Bingo');
    expect(manifest.short_name).toBe('Pisten-Bingo');
    expect(file('index.html')).toContain('<meta name="apple-mobile-web-app-title" content="Pisten-Bingo"');
    expect(file('index.html')).toContain('<title>Pisten-Bingo</title>');
  });

  it('zeigt einen weißen Berg auf Blauviolett statt des Rasters mit Häkchen', () => {
    const icon = file('public/icon.svg').toLowerCase();
    expect(icon).toContain('fill="#ffffff"');
    expect(icon).not.toContain('<rect x=');
  });
});

describe('S6 Logo als genau eine austauschbare Datei', () => {
  it('es gibt genau eine Logo-Datei', () => {
    const logos = readdirSync(new URL('../../public', import.meta.url)).filter((name) => name.startsWith('logo'));
    expect(logos).toEqual(['logo.svg']);
  });

  it('die App bindet sie an genau einer Stelle ein und zeichnet das Logo nirgends selbst', () => {
    const uses = sourceFiles().flatMap((path) => file(path).match(/\/logo\.svg/g) ?? []);
    expect(uses).toHaveLength(1);
  });
});

describe('S5 Anmelde-Mail heißt „Pisten-Bingo“', () => {
  it('Betreff und Text nennen den neuen Namen', () => {
    const config = file('supabase/config.jsonc');
    expect(config.match(/"subject": "Dein Pisten-Bingo-Code: \{\{ \.Token \}\}"/g)).toHaveLength(2);
    expect(file('supabase/templates/anmelde-code.html')).toContain(
      'Dein Code für Pisten-Bingo lautet <strong',
    );
    expect(file('supabase/templates/anmelde-code.html')).toContain('<title>Dein Pisten-Bingo-Code</title>');
  });

  it('die Mail kommt ohne Bilder und ohne eigene Schrift aus', () => {
    const template = file('supabase/templates/anmelde-code.html');
    expect(template).not.toMatch(/<img|@font-face|url\(/i);
  });
});

describe('V2 Anton kommt mit der App', () => {
  it('die Schrift wird aus dem eigenen Paket eingebunden, nicht von einem fremden Server', () => {
    expect(file('src/main.tsx')).toContain("import '@fontsource/anton/latin-400.css';");
    for (const path of [...sourceFiles(), 'index.html']) {
      expect(file(path), path).not.toMatch(/fonts\.googleapis|fonts\.gstatic|@import url\(/);
    }
  });
});
