// Links „Datenschutz“ und „Impressum“ auf die Vereinsseite (Issue #26, Szenarien S7 und S8), in iPhone-Größe mit
// WebKit gegen die lokale Supabase. Alle Personen und Adressen sind erfunden.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createAccount, latestMail, uniqueEmail } from '../support/local-supabase';

// Die Adressen stehen hier absichtlich noch einmal ausgeschrieben: Der Test prüft die App gegen den Text des Issues,
// nicht gegen sich selbst.
// Reihenfolge und Trennzeichen wie in der Fußzeile der Vereinsseite (Anmerkung aus der Vorschau, 04.12.2026).
// Festes Jahr wie auf der Vereinsseite (sebivtt/scpp-homepage#4, F7).
const COPYRIGHT = '© 2026 Ski Club Piste&Prosecco';
const LINKS = [
  { name: 'Impressum', url: 'https://scpisteundprosecco.de/impressum' },
  { name: 'Datenschutz', url: 'https://scpisteundprosecco.de/datenschutz' },
];

/** Die Vereinsseite wird im Test nicht wirklich aufgerufen; eine Ersatzseite genügt, um das neue Fenster zu prüfen. */
async function fakeClubSite(context: BrowserContext) {
  await context.route('https://scpisteundprosecco.de/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Vereinsseite</title>' }),
  );
}

/** Beide Links zeigen auf die richtige Adresse, öffnen ein neues Fenster und liegen unterhalb von `above`. */
async function expectLegalLinks(page: Page, above: { boundingBox(): Promise<{ y: number; height: number } | null> }) {
  const aboveBox = await above.boundingBox();
  const footer = page.getByRole('contentinfo');
  // Wie auf der Vereinsseite: links der Copyright-Hinweis, rechts „Impressum · Datenschutz“ (Vorschau, 05.12.2026).
  const copyright = footer.getByText(COPYRIGHT, { exact: true });
  const links = footer.getByText('Impressum · Datenschutz', { exact: true });
  await expect(copyright).toBeVisible();
  await expect(links).toBeVisible();
  // Auf dem iPhone untereinander und linksbündig, der Copyright-Hinweis oben.
  const copyrightBox = (await copyright.boundingBox())!;
  const linksBox = (await links.boundingBox())!;
  expect(linksBox.y).toBeGreaterThanOrEqual(copyrightBox.y + copyrightBox.height);
  expect(linksBox.x).toBeCloseTo(copyrightBox.x, 0);
  // Wie auf der Vereinsseite: immer ganz unten am Bildschirm, über einem dezenten Strich (Vorschau, 04.12.2026).
  const footerBox = await footer.boundingBox();
  expect(footerBox!.y + footerBox!.height).toBeCloseTo(page.viewportSize()!.height, 0);
  expect(await footer.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe('1px');
  expect(await footer.evaluate((element) => getComputedStyle(element).borderTopStyle)).toBe('solid');
  for (const { name, url } of LINKS) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
    await expect(link).toHaveAttribute('target', '_blank');
    // Ohne „noopener“ könnte die fremde Seite Bingo im ersten Fenster umleiten.
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    const linkBox = await link.boundingBox();
    expect(linkBox!.y).toBeGreaterThanOrEqual(aboveBox!.y + aboveBox!.height);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/**
 * Mit genug Platz (Rechner, iPhone quer) wie auf der Vereinsseite in einer Zeile: Copyright links, Links rechtsbündig.
 * Danach wieder iPhone-Größe.
 */
async function expectSideBySideWhenWide(page: Page) {
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 1024, height: 768 });
  const footer = page.getByRole('contentinfo');
  const footerBox = (await footer.boundingBox())!;
  const padding = await footer.evaluate((element) => parseFloat(getComputedStyle(element).paddingRight));
  const copyrightBox = (await footer.getByText(COPYRIGHT, { exact: true }).boundingBox())!;
  const linksBox = (await footer.getByText('Impressum · Datenschutz', { exact: true }).boundingBox())!;
  expect(linksBox.y).toBeCloseTo(copyrightBox.y, 0);
  expect(linksBox.x).toBeGreaterThan(copyrightBox.x + copyrightBox.width);
  expect(linksBox.x + linksBox.width).toBeCloseTo(footerBox.x + footerBox.width - padding, 0);
  await page.setViewportSize(size);
}

/** Tippt auf den Link und prüft, dass die Seite der Vereinsseite in einem neuen Fenster aufgeht. */
async function openInNewWindow(page: Page, name: string, url: string) {
  const popupOpened = page.context().waitForEvent('page');
  await page.getByRole('link', { name, exact: true }).click();
  const popup = await popupOpened;
  await popup.waitForLoadState();
  expect(popup.url()).toBe(url);
  await popup.close();
}

test.describe('erlaubt', () => {
  test('S7 Ben öffnet Datenschutz und Impressum ohne Anmeldung, das Eingetippte bleibt stehen', async ({ page, context }) => {
    await fakeClubSite(context);
    await page.goto('/');
    await page.getByLabel('Deine Mail-Adresse').fill('ben@example.org');
    await expectLegalLinks(page, page.getByRole('button', { name: 'Code schicken' }));
    await expectSideBySideWhenWide(page);

    for (const { name, url } of LINKS) {
      await openInNewWindow(page, name, url);
      await expect(page).toHaveURL(/127\.0\.0\.1:4173\/$/);
      await expect(page.getByLabel('Deine Mail-Adresse')).toHaveValue('ben@example.org');
    }
  });

  test('S8 Anna findet die Links nach der Anmeldung unter „Abmelden“', async ({ page, context }) => {
    await fakeClubSite(context);
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    await page.goto('/');
    await page.getByLabel('Deine Mail-Adresse').fill(email);
    await page.getByRole('button', { name: 'Code schicken' }).click();
    await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();

    await expectLegalLinks(page, page.getByRole('button', { name: 'Abmelden' }));
    for (const { name, url } of LINKS) {
      await openInNewWindow(page, name, url);
      await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
    }
  });
});
