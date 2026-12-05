// Rauchtest der Startseite in iPhone-Größe mit WebKit (Issue #1; seit #3 die Anmeldung).
import { expect, test } from '@playwright/test';

test('Startseite zeigt Überschrift und Anmeldung', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Pisten-Bingo' })).toBeVisible();
  await expect(page.getByLabel('Deine Mail-Adresse')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Code schicken' })).toBeVisible();
  await expect(page).toHaveTitle('Pisten-Bingo');
});

test('Startseite passt ohne seitliches Scrollen auf das iPhone', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('Service Worker ist aktiv', async ({ page }) => {
  await page.goto('/');
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe('http://127.0.0.1:4173/');
});

test('App-Beschreibung und Symbole werden ausgeliefert', async ({ request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).name).toBe('Pisten-Bingo');
  for (const file of ['/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/icon.svg']) {
    const response = await request.get(file);
    expect(response.ok(), file).toBe(true);
  }
});
