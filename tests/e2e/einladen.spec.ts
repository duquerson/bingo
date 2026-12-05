// Einladen und Beitreten (Issue #36, Szenarien E1–E7, V2–V6, G1, G3), in iPhone-Größe mit WebKit gegen die lokale
// Supabase. Tom, Anna, Ben, Dora und alle Adressen sind erfunden.
import { expect, test, type Page } from '@playwright/test';
import {
  addPlayer,
  adminClient,
  berlinDate,
  createAccount,
  createGameFor,
  endGame,
  latestMail,
  startGame,
  uniqueEmail,
} from '../support/local-supabase';

const OFFLINE = 'Keine Verbindung. Versuch es gleich noch einmal.';
const SIGNED_OUT = 'Du wurdest zu einem Bingo eingeladen. Melde dich an, um mitzuspielen.';

/** Meldet sich mit der Mail-Adresse an, ausgehend vom Mail-Feld. */
async function enterMailAndCode(page: Page, email: string) {
  await page.getByLabel('Deine Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Code schicken' }).click();
  await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

/** Meldet ein neues Konto mit Namen an und liefert seine Kennung; danach ist „Meine Spiele“ zu sehen. */
async function signIn(page: Page, name: string): Promise<string> {
  const email = uniqueEmail(name.toLowerCase());
  const id = await createAccount(email, name);
  await page.goto('/');
  await enterMailAndCode(page, email);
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

/** Ein Spiel von Tom (eigenes Konto, nicht angemeldet); liefert Kennung und Code. */
async function tomsGame(fields: Record<string, unknown> = {}): Promise<{ gameId: string; code: string; tomId: string }> {
  const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
  const gameId = await createGameFor(tomId, fields);
  return { gameId, code: await codeOf(gameId), tomId };
}

/** Die Seite eines Spiels ist offen; vor dem Start sehen Mitspieler statt des Bretts „Tom bereitet das Brett noch vor.“ */
async function expectGamePage(page: Page, title = 'Skiurlaub 2027') {
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(page.getByText('Einstellungen')).toBeVisible();
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('einladen', () => {
  test('E1 Tom tippt „Einladen“: Teilen-Menü mit Link und Code', async ({ page }) => {
    // Das echte Teilen-Menü des iPhones gibt es im Test nicht; festgehalten wird, was die App ihm übergibt.
    await page.addInitScript(() => {
      const shared: unknown[] = [];
      Object.assign(window, { shared });
      Object.defineProperty(navigator, 'share', { value: (data: unknown) => (shared.push(data), Promise.resolve()) });
    });
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await expect(page.getByText(`Code für die App: ${code}`)).toBeVisible();
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Einladen' }).click();
    const shared = await page.evaluate(() => (window as unknown as { shared: unknown[] }).shared);
    const link = `${new URL(page.url()).origin}/einladung/${code}`;
    expect(shared).toEqual([{ text: `Tritt meinem Bingo ‚Skiurlaub 2027‘ bei: ${link} – in der App: Code ${code}` }]);
  });

  test('Tom kopiert den Link', async ({ page }) => {
    await page.addInitScript(() => {
      const copied: string[] = [];
      Object.assign(window, { copied });
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: (text: string) => (copied.push(text), Promise.resolve()) },
      });
    });
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId);
    const code = await codeOf(gameId);
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await page.getByRole('button', { name: 'Link kopieren' }).click();
    await expect(page.getByText('Link kopiert.')).toBeVisible();
    const copied = await page.evaluate(() => (window as unknown as { copied: string[] }).copied);
    expect(copied).toEqual([`${new URL(page.url()).origin}/einladung/${code}`]);
  });

  test('Mitspieler sehen weder „Einladen“ noch den Code', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    const annaId = await signIn(page, 'Anna');
    await addPlayer(gameId, annaId);
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await expectGamePage(page);
    await expect(page.getByRole('button', { name: 'Einladen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Link kopieren' })).toHaveCount(0);
    await expect(page.getByText(code)).toHaveCount(0);
  });
});

test.describe('beitreten (erlaubt)', () => {
  test('E2 Anna öffnet den Link angemeldet, sieht die Einladung und tritt bei', async ({ page }) => {
    const { gameId, code } = await tomsGame({ ends_on: '2027-03-12' });
    const annaId = await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5 · bis 12.03.')).toBeVisible();
    await expect(page.getByText(`Code für die App: ${code}`)).toBeVisible();
    await expectNoSideScroll(page);
    // V3: Ansehen allein macht nicht zum Mitspieler.
    expect(await playersOf(gameId)).not.toContain(annaId);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(annaId);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' })).toContainText('In Vorbereitung · 5×5');
  });

  test('E3 Ben öffnet den Link ohne Anmeldung: weder Titel noch Namen, nach der Anmeldung zurück zur Einladung', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    await page.goto(`/einladung/${code}`);
    await expect(page.getByText(SIGNED_OUT)).toBeVisible();
    await expect(page.getByText('Skiurlaub 2027')).toHaveCount(0);
    await expect(page.getByText('Tom')).toHaveCount(0);
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Anmelden' }).click();

    // Ein neues Konto: erst der Name, dann zurück zur Einladung.
    const email = uniqueEmail('ben');
    const benId = await createAccount(email);
    await enterMailAndCode(page, email);
    await page.getByRole('textbox', { name: 'Wie sollen dich die anderen nennen?' }).fill('Ben');
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5')).toBeVisible();
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(benId);
  });

  test('E3 nach Neuladen während der Anmeldung geht es trotzdem zurück zur Einladung', async ({ page }) => {
    const { code } = await tomsGame();
    await page.goto(`/einladung/${code}`);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    const email = uniqueEmail('ben');
    await createAccount(email, 'Ben');
    await page.getByLabel('Deine Mail-Adresse').fill(email);
    await page.getByRole('button', { name: 'Code schicken' }).click();
    await expect(page.getByLabel('Code', { exact: true })).toBeVisible();
    await page.reload();
    await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5')).toBeVisible();
  });

  test('E4 Anna gibt in der App den Code klein ein und tritt bei', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    const annaId = await signIn(page, 'Anna');
    await page.getByRole('button', { name: 'Spiel beitreten' }).click();
    await expectNoSideScroll(page);
    await page.getByLabel('Code', { exact: true }).fill(code.toLowerCase());
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5')).toBeVisible();
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(annaId);
  });

  test('E5 Dora tritt bei, während das Spiel läuft', async ({ page }) => {
    const { gameId, code } = await tomsGame({ ends_on: berlinDate(5) });
    await startGame(gameId);
    const doraId = await signIn(page, 'Dora');
    await page.goto(`/einladung/${code}`);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(doraId);
  });

  test('E6 ein zweiter Ben bekommt den Hinweis und tritt mit „So lassen“ bei', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    await addPlayer(gameId, await createAccount(uniqueEmail('ben'), 'Ben'));
    const secondBenId = await signIn(page, 'Ben');
    await page.goto(`/einladung/${code}`);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expect(page.getByText('In diesem Spiel heißt schon jemand Ben. Möchtest du deinen Namen ändern?')).toBeVisible();
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'So lassen' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(secondBenId);
  });

  test('E6 „Name ändern“ ändert den Namen und führt zurück zur Einladung', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    await addPlayer(gameId, await createAccount(uniqueEmail('ben'), 'Ben'));
    const secondBenId = await signIn(page, 'Ben');
    await page.goto(`/einladung/${code}`);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await page.getByRole('button', { name: 'Name ändern' }).click();
    await page.getByRole('textbox', { name: 'Wie sollen dich die anderen nennen?' }).fill('Ben S.');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5')).toBeVisible();
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(secondBenId);
    const { data } = await adminClient().from('profiles').select('display_name').eq('id', secondBenId).single();
    expect(data).toEqual({ display_name: 'Ben S.' });
  });

  test('E7 Anna ist schon dabei und landet direkt im Spiel', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    const annaId = await signIn(page, 'Anna');
    await addPlayer(gameId, annaId);
    await page.goto(`/einladung/${code}`);
    await expectGamePage(page);
    await expect(page.getByRole('button', { name: 'Beitreten' })).toHaveCount(0);
  });
});

test.describe('beitreten (verboten)', () => {
  test('falscher Code in der App: Meldung, kein Beitritt', async ({ page }) => {
    await signIn(page, 'Carla');
    await page.getByRole('button', { name: 'Spiel beitreten' }).click();
    await page.getByLabel('Code', { exact: true }).fill('ABC');
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText('Diese Einladung gilt nicht mehr. Frag nach einer neuen.')).toBeVisible();
  });

  test('V4 Spiel vorbei', async ({ page }) => {
    const { gameId, code } = await tomsGame({ ends_on: berlinDate(3) });
    await endGame(gameId);
    await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await expect(page.getByText('Dieses Spiel ist schon vorbei.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Beitreten' })).toHaveCount(0);
    await expect(page.getByText('Skiurlaub 2027')).toHaveCount(0);
  });

  test('V5 Spiel voll', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    const guests = await Promise.all(Array.from({ length: 29 }, (_, i) => createAccount(uniqueEmail(`gast${i}`), `Gast ${i}`)));
    await adminClient().from('players').insert(guests.map((userId) => ({ game_id: gameId, user_id: userId })));
    await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await expect(page.getByText('Dieses Spiel ist voll.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Beitreten' })).toHaveCount(0);
  });

  test('V6 Tom hat das Spiel gelöscht', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    await adminClient().from('games').delete().eq('id', gameId);
    await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await expect(page.getByText('Diese Einladung gilt nicht mehr. Frag nach einer neuen.')).toBeVisible();
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByText('Meine Spiele')).toBeVisible();
  });
});

test.describe('Grenzfälle', () => {
  test('G1 zweimal schnell „Beitreten“: eine Mitgliedschaft', async ({ page }) => {
    const { gameId, code } = await tomsGame();
    const annaId = await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await page.getByRole('button', { name: 'Beitreten' }).dblclick();
    await expectGamePage(page);
    expect((await playersOf(gameId)).filter((id) => id === annaId)).toHaveLength(1);
  });

  test('G3 ohne Netz: Meldung, danach „Nochmal versuchen“', async ({ page, context }) => {
    const { code } = await tomsGame();
    await signIn(page, 'Anna');
    await page.getByRole('button', { name: 'Spiel beitreten' }).click();
    await page.getByLabel('Code', { exact: true }).fill(code);
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText(OFFLINE)).toBeVisible();
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
    await expect(page.getByText('Tom lädt dich zu ‚Skiurlaub 2027‘ ein · 5×5')).toBeVisible();
  });

  test('G3 ohne Netz beim Beitreten: Meldung, Beitreten geht danach', async ({ page, context }) => {
    const { gameId, code } = await tomsGame();
    const annaId = await signIn(page, 'Anna');
    await page.goto(`/einladung/${code}`);
    await expect(page.getByRole('button', { name: 'Beitreten' })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expect(page.getByText(OFFLINE)).toBeVisible();
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expectGamePage(page);
    expect(await playersOf(gameId)).toContain(annaId);
  });
});

test.describe('Befunde der unabhängigen Prüfung', () => {
  test('Befund 1: ein kaputter Link zeigt die Meldung statt einer weißen Seite', async ({ page }) => {
    await signIn(page, 'Anna');
    // Der lokale Testserver weist eine solche Adresse selbst ab; Cloudflare liefert dafür die App aus (wrangler.jsonc).
    // Deshalb bekommt die App die Adresse hier vor ihrem Start untergeschoben.
    await page.addInitScript(() => window.history.replaceState(null, '', '/einladung/%E0%A4%A'));
    await page.reload();
    await expect(page.getByText('Diese Einladung gilt nicht mehr. Frag nach einer neuen.')).toBeVisible();
  });

  test('Befund 4: ein Link mit falsch geformtem Code zählt nicht als Fehlversuch', async ({ page }) => {
    const annaId = await signIn(page, 'Anna');
    await page.goto('/einladung/abc');
    await expect(page.getByText('Diese Einladung gilt nicht mehr. Frag nach einer neuen.')).toBeVisible();
    const { count } = await adminClient().from('invite_attempts').select('user_id', { count: 'exact', head: true }).eq('user_id', annaId);
    expect(count).toBe(0);
  });

  test.describe(() => {
    // Ohne Service Worker, weil Playwright sonst die Anfragen der Seite nicht abfangen kann (wie in spiele.spec.ts).
    test.use({ serviceWorkers: 'block' });

    test('Befund 7: lädt der Code nicht, hilft „Nochmal versuchen“; alte Meldungen verschwinden', async ({ page }) => {
      await page.addInitScript(() => {
        let calls = 0;
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: () => (calls++ === 0 ? Promise.reject(new Error('verweigert')) : Promise.resolve()) },
        });
      });
      const tomId = await signIn(page, 'Tom');
      const gameId = await createGameFor(tomId);
      const code = await codeOf(gameId);
      await page.route(/\/rest\/v1\/game_invites/, (route) => route.abort());
      await page.reload();
      await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
      await page.getByRole('button', { name: 'Nochmal versuchen' }).waitFor();
      await page.unroute(/\/rest\/v1\/game_invites/);
      await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
      await expect(page.getByText(`Code für die App: ${code}`)).toBeVisible();
      await page.getByRole('button', { name: 'Link kopieren' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await page.getByRole('button', { name: 'Link kopieren' }).click();
      await expect(page.getByText('Link kopiert.')).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  });
});

