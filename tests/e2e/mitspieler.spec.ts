// Mitspieler verwalten (Issue #37, Szenarien M1, M2, M4–M6, V7–V9, V12, G5), in iPhone-Größe mit WebKit gegen die
// lokale Supabase. Tom, Anna, Ben und alle Adressen sind erfunden.
import { expect, test, type Page } from '@playwright/test';
import {
  addPlayer,
  adminClient,
  createAccount,
  createGameFor,
  endGame,
  latestMail,
  uniqueEmail,
} from '../support/local-supabase';

const OFFLINE = 'Keine Verbindung. Versuch es gleich noch einmal.';
const REMOVE_BEN = 'Ben entfernen? Sein Stand und seine Beweise werden gelöscht.';
const LEAVE = 'Wirklich austreten? Dein Stand und deine Beweise werden gelöscht.';
const RENEW = 'Neuen Link und Code erstellen? Die alten gehen dann nicht mehr. Wer schon dabei ist, bleibt dabei.';
const REMOVED = 'Du wurdest aus diesem Spiel entfernt.';

/** Meldet ein neues Konto mit Namen an und liefert seine Kennung; danach ist „Meine Spiele“ zu sehen. */
async function signIn(page: Page, name: string): Promise<string> {
  const email = uniqueEmail(name.toLowerCase());
  const id = await createAccount(email, name);
  await page.goto('/');
  await page.getByLabel('Deine Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Code schicken' }).click();
  await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.getByRole('heading', { name: `Hallo ${name}`, exact: true })).toBeVisible();
  return id;
}

async function codeOf(gameId: string): Promise<string> {
  const { data } = await adminClient().from('game_invites').select('code').eq('game_id', gameId).single();
  return (data as { code: string }).code;
}

async function playersOf(gameId: string): Promise<string[]> {
  const { data } = await adminClient().from('players').select('user_id').eq('game_id', gameId);
  return ((data ?? []) as { user_id: string }[]).map((row) => row.user_id);
}

/** Öffnet das Spiel aus „Meine Spiele“ (nach Neuladen, damit die Liste die Testdaten kennt). */
async function openGame(page: Page) {
  await page.reload();
  await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
  await expect(page.getByRole('heading', { name: 'Skiurlaub 2027', exact: true })).toBeVisible();
}

/** Der Eintrag einer Person in der Liste „Mitspieler“ bzw. „Entfernt“. */
function entry(page: Page, list: 'Mitspieler' | 'Entfernt', name: string) {
  return page.getByRole('list', { name: list }).getByRole('listitem').filter({ hasText: name });
}

/** Bestätigt die nächste Rückfrage und hält ihren Wortlaut fest. */
function acceptNextDialog(page: Page): { question: () => string } {
  let question = '';
  page.once('dialog', (dialog) => {
    question = dialog.message();
    void dialog.accept();
  });
  return { question: () => question };
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Ein Spiel von Tom mit Anna und Ben; `as` meldet eine der drei Personen an. */
async function gameWithAnnaAndBen(page: Page, as: 'Tom' | 'Anna') {
  const ids = { tomId: '', annaId: '', benId: '' };
  if (as === 'Tom') ids.tomId = await signIn(page, 'Tom');
  else ids.tomId = await createAccount(uniqueEmail('tom'), 'Tom');
  if (as === 'Anna') ids.annaId = await signIn(page, 'Anna');
  else ids.annaId = await createAccount(uniqueEmail('anna'), 'Anna');
  ids.benId = await createAccount(uniqueEmail('ben'), 'Ben');
  const gameId = await createGameFor(ids.tomId);
  await addPlayer(gameId, ids.annaId);
  await addPlayer(gameId, ids.benId);
  return { gameId, ...ids };
}

test.describe('Mitspieler sehen', () => {
  test('M1 Anna sieht die Namen aller Mitspieler, aber keine Knöpfe zum Verwalten', async ({ page }) => {
    await gameWithAnnaAndBen(page, 'Anna');
    await openGame(page);
    for (const name of ['Tom', 'Anna', 'Ben']) await expect(entry(page, 'Mitspieler', name)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entfernen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Link erneuern' })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Entfernt' })).toHaveCount(0);
    await expect(page.getByText('@example.org')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Austreten' })).toBeVisible();
    await expectNoSideScroll(page);
  });

  test('V9 Tom sieht „Entfernen“ bei allen außer sich selbst und kein „Austreten“', async ({ page }) => {
    await gameWithAnnaAndBen(page, 'Tom');
    await openGame(page);
    await expect(entry(page, 'Mitspieler', 'Ben').getByRole('button', { name: 'Entfernen' })).toBeVisible();
    await expect(entry(page, 'Mitspieler', 'Anna').getByRole('button', { name: 'Entfernen' })).toBeVisible();
    await expect(entry(page, 'Mitspieler', 'Tom').getByRole('button', { name: 'Entfernen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Austreten' })).toHaveCount(0);
    await expectNoSideScroll(page);
  });
});

test.describe('verwalten (Ersteller)', () => {
  test('M2 und M4 Tom entfernt Ben mit Rückfrage und lässt ihn wieder zu', async ({ page }) => {
    const { gameId, benId } = await gameWithAnnaAndBen(page, 'Tom');
    await openGame(page);
    const dialog = acceptNextDialog(page);
    await entry(page, 'Mitspieler', 'Ben').getByRole('button', { name: 'Entfernen' }).click();
    await expect(entry(page, 'Entfernt', 'Ben')).toBeVisible();
    expect(dialog.question()).toBe(REMOVE_BEN);
    await expect(entry(page, 'Mitspieler', 'Ben')).toHaveCount(0);
    expect(await playersOf(gameId)).not.toContain(benId);
    await expectNoSideScroll(page);

    await entry(page, 'Entfernt', 'Ben').getByRole('button', { name: 'Wieder zulassen' }).click();
    await expect(page.getByRole('list', { name: 'Entfernt' })).toHaveCount(0);
    const { data } = await adminClient().from('removed_players').select('user_id').eq('game_id', gameId);
    expect(data).toEqual([]);
  });

  test('M2 bricht Tom die Rückfrage ab, bleibt Ben dabei', async ({ page }) => {
    const { gameId, benId } = await gameWithAnnaAndBen(page, 'Tom');
    await openGame(page);
    page.once('dialog', (dialog) => void dialog.dismiss());
    await entry(page, 'Mitspieler', 'Ben').getByRole('button', { name: 'Entfernen' }).click();
    await expect(entry(page, 'Mitspieler', 'Ben')).toBeVisible();
    expect(await playersOf(gameId)).toContain(benId);
  });

  test('M6 Tom erneuert Link und Code mit Rückfrage; der neue Code steht sofort da', async ({ page }) => {
    const { gameId } = await gameWithAnnaAndBen(page, 'Tom');
    const oldCode = await codeOf(gameId);
    await openGame(page);
    await expect(page.getByText(`Code für die App: ${oldCode}`)).toBeVisible();
    const dialog = acceptNextDialog(page);
    await page.getByRole('button', { name: 'Link erneuern' }).click();
    await expect(page.getByText(`Code für die App: ${oldCode}`)).toHaveCount(0);
    expect(dialog.question()).toBe(RENEW);
    const newCode = await codeOf(gameId);
    expect(newCode).not.toBe(oldCode);
    await expect(page.getByText(`Code für die App: ${newCode}`)).toBeVisible();
    await expect(entry(page, 'Mitspieler', 'Ben')).toBeVisible();
  });

  test('V12 nach dem Spielende: kein „Entfernen“, kein „Wieder zulassen“, kein „Austreten“', async ({ page }) => {
    const { gameId, benId } = await gameWithAnnaAndBen(page, 'Tom');
    await adminClient().from('players').delete().eq('game_id', gameId).eq('user_id', benId);
    await adminClient().from('removed_players').insert({ game_id: gameId, user_id: benId });
    await endGame(gameId);
    await openGame(page);
    await expect(entry(page, 'Mitspieler', 'Anna')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entfernen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Wieder zulassen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Austreten' })).toHaveCount(0);
  });
});

test.describe('austreten (Mitspieler)', () => {
  test('M5 Anna tritt mit Rückfrage aus und ist zurück bei „Meine Spiele“ ohne das Spiel', async ({ page }) => {
    const { gameId, annaId } = await gameWithAnnaAndBen(page, 'Anna');
    await openGame(page);
    const dialog = acceptNextDialog(page);
    await page.getByRole('button', { name: 'Austreten' }).click();
    await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
    expect(dialog.question()).toBe(LEAVE);
    await expect(page.getByText('Skiurlaub 2027')).toHaveCount(0);
    expect(await playersOf(gameId)).not.toContain(annaId);
  });

  test('V12 nach dem Spielende sieht Anna kein „Austreten“', async ({ page }) => {
    const { gameId } = await gameWithAnnaAndBen(page, 'Anna');
    await endGame(gameId);
    await openGame(page);
    await expect(entry(page, 'Mitspieler', 'Tom')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Austreten' })).toHaveCount(0);
  });
});

test.describe('entfernt', () => {
  test('V7 Ben (entfernt) öffnet den Link: „Du wurdest aus diesem Spiel entfernt.“, kein Beitreten', async ({ page }) => {
    const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
    const benId = await signIn(page, 'Ben');
    const gameId = await createGameFor(tomId);
    await adminClient().from('removed_players').insert({ game_id: gameId, user_id: benId });
    await page.goto(`/einladung/${await codeOf(gameId)}`);
    await expect(page.getByText(REMOVED)).toBeVisible();
    await expect(page.getByText('Skiurlaub 2027')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Beitreten' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Nochmal versuchen' })).toHaveCount(0);
  });
});

test.describe('ohne Netz', () => {
  test('G5 Entfernen, Erneuern und Austreten ohne Netz: Meldung, nichts ändert sich', async ({ page, context }) => {
    const { gameId, benId } = await gameWithAnnaAndBen(page, 'Tom');
    const code = await codeOf(gameId);
    await openGame(page);
    await context.setOffline(true);
    page.on('dialog', (dialog) => void dialog.accept());
    await entry(page, 'Mitspieler', 'Ben').getByRole('button', { name: 'Entfernen' }).click();
    await expect(page.getByText(OFFLINE)).toBeVisible();
    await expect(entry(page, 'Mitspieler', 'Ben')).toBeVisible();
    await page.getByRole('button', { name: 'Link erneuern' }).click();
    await expect(page.getByText(OFFLINE).nth(1)).toBeVisible();
    await expect(page.getByText(`Code für die App: ${code}`)).toBeVisible();
    await context.setOffline(false);
    expect(await playersOf(gameId)).toContain(benId);
    expect(await codeOf(gameId)).toBe(code);
  });

  test('G5 Austreten ohne Netz: Meldung, Anna bleibt im Spiel', async ({ page, context }) => {
    const { gameId, annaId } = await gameWithAnnaAndBen(page, 'Anna');
    await openGame(page);
    await context.setOffline(true);
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Austreten' }).click();
    await expect(page.getByText(OFFLINE)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Skiurlaub 2027', exact: true })).toBeVisible();
    await context.setOffline(false);
    expect(await playersOf(gameId)).toContain(annaId);
  });
});

test.describe('Befunde der unabhängigen Prüfung', () => {
  test('B2 Anna ist schon ausgetreten, Tom tippt noch „Entfernen“: Anna verschwindet, keine Fehlermeldung', async ({ page }) => {
    const { gameId, annaId } = await gameWithAnnaAndBen(page, 'Tom');
    await openGame(page);
    await adminClient().from('players').delete().eq('game_id', gameId).eq('user_id', annaId);
    page.once('dialog', (dialog) => void dialog.accept());
    await entry(page, 'Mitspieler', 'Anna').getByRole('button', { name: 'Entfernen' }).click();
    await expect(entry(page, 'Mitspieler', 'Anna')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Entfernt' })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test.describe(() => {
    // Ohne Service Worker, weil Playwright sonst die Anfragen der Seite nicht abfangen kann (wie in einladen.spec.ts).
    test.use({ serviceWorkers: 'block' });

    test('B3 die Antwort auf „Link erneuern“ geht verloren: die Karte zeigt trotzdem den gültigen Code', async ({ page }) => {
      const { gameId } = await gameWithAnnaAndBen(page, 'Tom');
      const oldCode = await codeOf(gameId);
      await openGame(page);
      // Die Anfrage kommt bei der Datenbank an, die Antwort aber nicht beim Gerät (Funkloch).
      await page.route(/\/rest\/v1\/rpc\/renew_invite/, async (route) => {
        await route.fetch();
        await route.abort('internetdisconnected');
      });
      page.once('dialog', (dialog) => void dialog.accept());
      await page.getByRole('button', { name: 'Link erneuern' }).click();
      await expect.poll(() => codeOf(gameId)).not.toBe(oldCode);
      await expect(page.getByText(`Code für die App: ${await codeOf(gameId)}`)).toBeVisible();
      await expect(page.getByText(`Code für die App: ${oldCode}`)).toHaveCount(0);
    });
  });
});
