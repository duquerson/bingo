// Betrieb (NFA-02, NFA-03, Issue #21): Vorschau je Pull Request gegen die Testdatenbank,
// Veröffentlichen nach dem Übernehmen in main, Schlüssel nie in der App. Wo was läuft: docs/betrieb.md.
// Die Abläufe laufen nur auf GitHub mit echten Schlüsseln; hier wird geprüft, was in den Dateien steht.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const preview = () => read('.github/workflows/vorschau.yml');
const publish = () => read('.github/workflows/veroeffentlichen.yml');

/** Die Datei als Zeilen ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const withoutComments = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*(#|\/\/)/.test(line))
    .join('\n');

/** Stelle von `needle` im Text; schlägt fehl, wenn sie fehlt, damit ein Reihenfolge-Vergleich nicht mit -1 rechnet. */
function positionOf(text: string, needle: string) {
  const position = withoutComments(text).indexOf(needle);
  expect(position, `„${needle}“ kommt vor`).toBeGreaterThanOrEqual(0);
  return position;
}

type Route = { pattern: string; custom_domain?: boolean };
type WranglerConfig = {
  name: string;
  workers_dev: boolean;
  preview_urls: boolean;
  routes: Route[];
  assets: { directory: string; not_found_handling: string };
};
const wrangler = () => JSON.parse(withoutComments(read('wrangler.jsonc'))) as WranglerConfig;

describe('Vorschau je Pull Request', () => {
  it('läuft bei jedem Pull Request', () => {
    expect(withoutComments(preview())).toMatch(/^on:\s*\n\s+pull_request:/m);
  });

  it('nutzt nur die Testumgebung, nie die echte', () => {
    expect(withoutComments(preview())).toContain('environment: preview');
    expect(withoutComments(preview())).not.toContain('production');
  });

  it('bringt Datenbankänderungen in die Testdatenbank, bevor die App hochgeladen wird', () => {
    expect(positionOf(preview(), 'supabase db push')).toBeLessThan(positionOf(preview(), 'versions upload'));
  });

  it('lädt die App nur als Vorschau mit fester Adresse je Pull Request hoch, ohne sie zu veröffentlichen', () => {
    expect(withoutComments(preview())).toContain('--preview-alias pr-${{ github.event.pull_request.number }}');
    expect(withoutComments(preview())).not.toMatch(/wrangler deploy|command: deploy/);
  });

  it('bestätigt die Übertragung in die Testdatenbank selbst, weil auf GitHub niemand nachgefragt werden kann', () => {
    expect(withoutComments(preview())).toContain('supabase db push --yes --remote=');
  });

  it('meldet einen Fehler, wenn die Vorschau-Adresse nach dem Hochladen nicht die App zeigt', () => {
    const address = 'https://pr-${{ github.event.pull_request.number }}-bingo.scpisteundprosecco.workers.dev/';
    expect(positionOf(preview(), 'versions upload')).toBeLessThan(positionOf(preview(), address));
    expect(withoutComments(preview())).toContain('<title>Pisten-Bingo</title>');
  });

  it('läuft nicht für Pull Requests aus fremden Kopien des Repos', () => {
    expect(withoutComments(preview())).toContain('github.event.pull_request.head.repo.full_name == github.repository');
  });
});

describe('Veröffentlichen nach dem Übernehmen in main', () => {
  it('startet erst, wenn die Prüfungen auf main grün sind', () => {
    const text = withoutComments(publish());
    expect(text).toMatch(/workflow_run:\s*\n\s+workflows: \[Prüfungen\]/);
    expect(text).toContain('branches: [main]');
    expect(text).toContain("github.event.workflow_run.conclusion == 'success'");
  });

  it('baut genau den geprüften Stand', () => {
    expect(withoutComments(publish())).toContain('ref: ${{ github.event.workflow_run.head_sha }}');
  });

  it('nutzt die echte Umgebung, nie die Testumgebung', () => {
    expect(withoutComments(publish())).toContain('environment: production');
    expect(withoutComments(publish())).not.toContain('environment: preview');
  });

  it('bringt Datenbankänderungen in die echte Datenbank, bevor die App veröffentlicht wird', () => {
    expect(positionOf(publish(), 'supabase db push')).toBeLessThan(positionOf(publish(), 'command: deploy'));
  });

  it('bestätigt die Übertragung in die echte Datenbank selbst, weil auf GitHub niemand nachgefragt werden kann', () => {
    expect(withoutComments(publish())).toContain('supabase db push --yes --remote=');
  });

  it('veröffentlicht keinen älteren Stand, wenn main inzwischen weiter ist', () => {
    const text = withoutComments(publish());
    expect(positionOf(publish(), 'git ls-remote origin refs/heads/main')).toBeLessThan(positionOf(publish(), 'supabase db push'));
    expect(text).toContain('if: steps.current.outputs.latest == \'true\'');
    // Jeder Schritt nach der Prüfung, der etwas ändert, hängt an ihrem Ergebnis.
    const guarded = text.split('steps.current.outputs.latest').length - 1;
    expect(guarded, 'Datenbank, Bauen und Veröffentlichen sind an die Prüfung gebunden').toBeGreaterThanOrEqual(3);
  });

  it('veröffentlicht nie zwei Fassungen gleichzeitig', () => {
    expect(withoutComments(publish())).toMatch(/concurrency:\s*\n\s+group: production\s*\n\s+cancel-in-progress: false/);
  });
});

describe('Hosting bei Cloudflare', () => {
  it('läuft unter bingo.scpisteundprosecco.de; die Hauptadresse bleibt frei', () => {
    expect(wrangler().routes).toEqual([{ pattern: 'bingo.scpisteundprosecco.de', custom_domain: true }]);
  });

  it('ist im Betrieb nur unter der eigenen Adresse erreichbar, Vorschauen unter eigenen Adressen', () => {
    expect(wrangler().workers_dev).toBe(false);
    expect(wrangler().preview_urls).toBe(true);
  });

  it('liefert die gebaute App aus und zeigt bei unbekannten Pfaden die App statt eines Fehlers', () => {
    expect(wrangler().assets).toEqual({ directory: './dist', not_found_handling: 'single-page-application' });
  });
});

/** Alle Dateien unter einem Ordner, rekursiv. */
function filesBelow(dir: string): string[] {
  const url = new URL(dir, root);
  if (!existsSync(url)) return [];
  return readdirSync(url).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(new URL(path, root)).isDirectory() ? filesBelow(path) : [path];
  });
}

describe('Zugangsschlüssel', () => {
  it('.env.example nennt nur öffentliche Werte, und die sind erkennbar erfunden', () => {
    const entries = read('.env.example')
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.startsWith('#'));
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const [key, value] = entry.split('=');
      expect(['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']).toContain(key);
      expect(value, key).toMatch(/beispiel|example/i);
    }
  });

  it('der geheime Supabase-Schlüssel und die Datenbank-Verbindung kommen nie in die App', () => {
    const appFiles = ['index.html', '.env.example', 'wrangler.jsonc', ...filesBelow('src'), ...filesBelow('public')];
    for (const file of appFiles.filter((name) => !name.endsWith('.png'))) {
      expect(read(file), file).not.toMatch(/service_role|sb_secret_|SUPABASE_DB_URL|SUPABASE_ACCESS_TOKEN/i);
    }
  });

  it('die App bekommt beim Bauen nur die öffentlichen Werte', () => {
    for (const workflow of [preview(), publish()]) {
      const names = [...workflow.matchAll(/secrets\.(VITE_\w+)/g)].map((match) => match[1]);
      expect(names.length).toBeGreaterThan(0);
      expect(new Set(names)).toEqual(new Set(['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']));
    }
  });
});
