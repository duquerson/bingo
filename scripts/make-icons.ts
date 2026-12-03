// Erzeugt die PNG-Symbole aus public/icon.svg (Issue #1). Aufruf: npm run icons
// Gerendert mit WebKit aus Playwright, das ohnehin für die Tests da ist; so braucht es kein Grafikpaket.
import { readFileSync, writeFileSync } from 'node:fs';
import { webkit } from '@playwright/test';

const SIZES: Record<string, number> = {
  'icon-192.png': 192,
  'icon-512.png': 512,
  'apple-touch-icon.png': 180,
};

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const browser = await webkit.launch();
try {
  for (const [file, size] of Object.entries(SIZES)) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    writeFileSync(new URL(`../public/${file}`, import.meta.url), await page.screenshot({ type: 'png' }));
    await page.close();
  }
} finally {
  await browser.close();
}
