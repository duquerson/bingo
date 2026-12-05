// Vorbereitung für den Home-Bildschirm (NFA-01, Issue #1): App-Beschreibung, Symbole, Service Worker.
// Ob sich die App auf dem iPhone wirklich hinzufügen lässt, prüft #2 (braucht https).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const publicFile = (name: string) => new URL(`../../public/${name}`, import.meta.url);
const indexHtml = () => readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

type ManifestIcon = { src: string; sizes: string; type: string };
type Manifest = {
  name: string;
  short_name: string;
  display: string;
  start_url: string;
  lang: string;
  icons: ManifestIcon[];
};

const readManifest = () => JSON.parse(readFileSync(publicFile('manifest.webmanifest'), 'utf8')) as Manifest;

/** Breite und Höhe eines PNG stehen fest an Stelle 16 bis 23 der Datei (Kopfteil „IHDR“). */
function pngSize(name: string) {
  const bytes = readFileSync(publicFile(name));
  expect(bytes.subarray(1, 4).toString('ascii'), `${name} ist ein PNG`).toBe('PNG');
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe('App-Beschreibung (Web App Manifest)', () => {
  it('heißt „Pisten-Bingo“ (seit #38)', () => {
    expect(readManifest().name).toBe('Pisten-Bingo');
    expect(readManifest().short_name).toBe('Pisten-Bingo');
  });

  it('öffnet ohne Adressleiste', () => {
    expect(readManifest().display).toBe('standalone');
  });

  it('startet auf der Startseite und ist auf Deutsch', () => {
    expect(readManifest().start_url).toBe('/');
    expect(readManifest().lang).toBe('de');
  });

  it('nennt Symbole in 192 und 512 Pixeln, und die Dateien haben genau diese Größe', () => {
    const icons = readManifest().icons;
    for (const size of ['192x192', '512x512']) {
      const icon = icons.find((entry) => entry.sizes === size);
      expect(icon, `Symbol ${size} im Manifest`).toBeDefined();
      expect(icon?.type).toBe('image/png');
      expect(pngSize(icon!.src.replace(/^\//, ''))).toBe(size);
    }
  });
});

describe('Startseite ist für den Home-Bildschirm vorbereitet', () => {
  it('verweist auf die App-Beschreibung', () => {
    expect(indexHtml()).toContain('<link rel="manifest" href="/manifest.webmanifest"');
  });

  it('hat ein Apple-Touch-Icon in 180 Pixeln', () => {
    expect(indexHtml()).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png"');
    expect(pngSize('apple-touch-icon.png')).toBe('180x180');
  });

  it('hat ein Symbol für den Browser-Tab', () => {
    expect(indexHtml()).toContain('<link rel="icon" href="/icon.svg" type="image/svg+xml"');
    expect(existsSync(publicFile('icon.svg'))).toBe(true);
  });

  it('zeigt den Namen „Pisten-Bingo“ unter dem Symbol auf dem iPhone (seit #38)', () => {
    expect(indexHtml()).toContain('<meta name="apple-mobile-web-app-title" content="Pisten-Bingo"');
  });

  it('ist auf Deutsch und passt sich der Handybreite an', () => {
    expect(indexHtml()).toContain('<html lang="de">');
    expect(indexHtml()).toContain('<meta name="viewport" content="width=device-width, initial-scale=1');
  });

  it('bringt einen Service Worker mit', () => {
    expect(existsSync(publicFile('sw.js'))).toBe(true);
  });
});
