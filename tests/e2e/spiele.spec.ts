// „Meine Spiele“ und Spiel anlegen (Issue #32, Szenarien A1–A8, V1, V3–V5, G1–G4), in iPhone-Größe mit WebKit gegen
// die lokale Supabase. Tom, Anna und alle Adressen sind erfunden.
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

const EMPTY = 'Noch keine Spiele. Leg eins an oder lass dich einladen.';
const OFFLINE = 'Keine Verbindung. Versuch es gleich noch einmal.';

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

/** Eintrag eines Spiels in „Meine Spiele“. */
const entry = (page: Page, title: string) => page.getByRole('listitem').filter({ hasText: title });

/** Ein Häkchen der Voreinstellung für den Nachweis (Nachtrag vom 05.12.2026). */
const proof = (page: Page, label: 'Keiner' | 'Foto' | 'Video' | 'Bestätigung') =>
  page.getByRole('group', { name: 'Nachweis für neue Felder' }).getByLabel(label, { exact: true });

/** Welche der vier Häkchen gesetzt sind. */
async function checkedProofs(page: Page) {
  const checked: string[] = [];
  for (const label of ['Keiner', 'Foto', 'Video', 'Bestätigung'] as const) {
    if (await proof(page, label).isChecked()) checked.push(label);
  }
  return checked;
}

async function gamesOf(userId: string) {
  const { data } = await adminClient().from('games').select('*').eq('creator_id', userId);
  return data ?? [];
}

/** Öffnet die Einstellungen eines Spiels aus „Meine Spiele“. */
async function openGame(page: Page, title: string) {
  await entry(page, title).getByRole('button').click();
  await expect(page.getByLabel('Titel')).toBeVisible();
}

/** Speichert ein Textfeld wie beim Weitertippen in ein anderes Feld. */
async function fillAndLeave(page: Page, label: string, value: string) {
  await page.getByLabel(label).fill(value);
  await page.getByLabel(label).blur();
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('erlaubt', () => {
  test('A1 Tom ohne Spiele sieht den Hinweis und „Neues Spiel“', async ({ page }) => {
    await signIn(page, 'Tom');
    await expect(page.getByText('Meine Spiele')).toBeVisible();
    await expect(page.getByText(EMPTY)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible();
    await expect(page.getByText('Hier erscheinen bald deine Spiele.')).toHaveCount(0);
    await expectNoSideScroll(page);
  });

  test('A2 Tom legt „Skiurlaub 2027“ mit 5×5 an und ist darin Mitspieler', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await expect(page.getByRole('heading', { name: 'Neues Spiel' })).toBeVisible();
    await expectNoSideScroll(page);
    await page.getByLabel('Titel').fill('Skiurlaub 2027');
    await page.getByLabel('Größe').selectOption('5');
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();

    // Nach dem Anlegen stehen die Einstellungen des neuen Spiels da.
    await expect(page.getByLabel('Titel')).toHaveValue('Skiurlaub 2027');
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(entry(page, 'Skiurlaub 2027')).toContainText('In Vorbereitung · 5×5 · Du leitest');
    await expect(page.getByText(EMPTY)).toHaveCount(0);

    const [game] = await gamesOf(tomId);
    const { data: players } = await adminClient().from('players').select('user_id').eq('game_id', game!.id);
    expect(players).toEqual([{ user_id: tomId }]);
  });

  test('Beispiel aus dem Issue: alle Einstellungen schon beim Anlegen', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    // Standardwerte (Akzeptanzkriterien).
    await expect(page.getByLabel('Freifeld in der Mitte')).not.toBeChecked();
    await expect(page.getByLabel('Jeder bekommt eine eigene Anordnung')).toBeChecked();
    await expect(page.getByLabel('Mitspieler sehen die Aufgaben schon vor dem Start')).not.toBeChecked();
    expect(await checkedProofs(page)).toEqual(['Keiner']);
    await expect(page.getByLabel('Enddatum (freiwillig)')).toHaveValue('');

    await page.getByLabel('Titel').fill('Skiurlaub 2027');
    await page.getByLabel('Größe').selectOption('5');
    await page.getByLabel('Freifeld in der Mitte').check();
    await proof(page, 'Foto').check();
    await proof(page, 'Bestätigung').check();
    await page.getByLabel('Enddatum (freiwillig)').fill(berlinDate(97));
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeVisible();

    expect(await gamesOf(tomId)).toMatchObject([
      { title: 'Skiurlaub 2027', size: 5, free_cell: true, default_proof_types: ['photo', 'confirmation'], ends_on: berlinDate(97) },
    ]);
  });

  test('A3 Freifeld bei 5×5: die Mitte zeigt „Frei“, nötig sind 24 Aufgaben', async ({ page }) => {
    await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.getByLabel('Größe').selectOption('5');
    await expect(page.getByText('Nötig sind 25 Aufgaben.')).toBeVisible();
    await expect(page.getByText('Frei', { exact: true })).toHaveCount(0);
    await page.getByLabel('Freifeld in der Mitte').check();
    await expect(page.getByText('Nötig sind 24 Aufgaben.')).toBeVisible();
    const cells = page.getByTestId('brett').locator('[data-cell]');
    await expect(cells).toHaveCount(25);
    await expect(cells.nth(12)).toHaveText('Frei');
  });

  test('A4 Tom setzt das Enddatum und entfernt es wieder; beides wird sofort gespeichert', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await page.getByLabel('Enddatum (freiwillig)').fill(berlinDate(97));
    await expect.poll(async () => (await gamesOf(tomId))[0]?.ends_on).toBe(berlinDate(97));
    await page.getByRole('button', { name: 'Enddatum entfernen' }).click();
    await expect(page.getByLabel('Enddatum (freiwillig)')).toHaveValue('');
    await expect.poll(async () => (await gamesOf(tomId))[0]?.ends_on).toBeNull();
  });

  test('A5 vor dem Start ändert Tom Titel, Voreinstellung und beide Schalter, sofort gespeichert', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await fillAndLeave(page, 'Titel', 'Skiurlaub 2027 am Arlberg');
    await proof(page, 'Bestätigung').check();
    await page.getByLabel('Jeder bekommt eine eigene Anordnung').uncheck();
    await page.getByLabel('Mitspieler sehen die Aufgaben schon vor dem Start').check();
    await expect
      .poll(async () => (await gamesOf(tomId))[0])
      .toMatchObject({
        title: 'Skiurlaub 2027 am Arlberg',
        default_proof_types: ['confirmation'],
        shuffle_per_player: false,
        tasks_visible_before_start: true,
      });
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(entry(page, 'Skiurlaub 2027 am Arlberg')).toBeVisible();
  });

  test('A6 Tom löscht ein Spiel vor dem Start nach der Rückfrage', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');

    // Erst abbrechen: Das Spiel bleibt.
    page.once('dialog', (dialog) => void dialog.dismiss());
    await page.getByRole('button', { name: 'Spiel löschen' }).click();
    expect(await gamesOf(tomId)).toHaveLength(1);

    let question = '';
    page.once('dialog', (dialog) => {
      question = dialog.message();
      void dialog.accept();
    });
    await page.getByRole('button', { name: 'Spiel löschen' }).click();
    await expect(page.getByText(EMPTY)).toBeVisible();
    expect(question).toBe('Spiel ‚Skiurlaub 2027‘ wirklich löschen?');
    expect(await gamesOf(tomId)).toEqual([]);
  });

  test('A7 nach dem Start ändert Tom Titel und Enddatum; Anna sieht die Änderung', async ({ page, browser }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId);
    await startGame(gameId);
    await page.reload();
    await expect(entry(page, 'Skiurlaub 2027')).toContainText('Läuft · 5×5 · Du leitest');
    await openGame(page, 'Skiurlaub 2027');
    await fillAndLeave(page, 'Titel', 'Skiurlaub läuft');
    await page.getByLabel('Enddatum (freiwillig)').fill(berlinDate(7));
    await expect.poll(async () => (await gamesOf(tomId))[0]?.ends_on).toBe(berlinDate(7));

    const annasPhone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await addPlayer(gameId, await signIn(annasPhone, 'Anna'));
    await annasPhone.reload();
    const [, month, day] = berlinDate(7).split('-');
    await expect(entry(annasPhone, 'Skiurlaub läuft')).toContainText(`Läuft bis ${day}.${month}. · 5×5`);
    await annasPhone.close();
  });

  test('A8 laufende oben, dann in Vorbereitung, dann beendete', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const ended = await createGameFor(tomId, { title: 'Vorjahr' });
    await endGame(ended);
    await createGameFor(tomId, { title: 'Ostern' });
    const running = await createGameFor(tomId, { title: 'Skiurlaub 2027' });
    await startGame(running);
    await page.reload();
    await expect(page.getByRole('listitem')).toHaveText([/Skiurlaub 2027.*Läuft/, /Ostern.*In Vorbereitung/, /Vorjahr.*Beendet/]);
  });
});

test.describe('verboten', () => {
  test('V1, N5 Anna sieht die Einstellungen von Toms Spiel, ändert und löscht aber nichts', async ({ page }) => {
    const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
    const gameId = await createGameFor(tomId, { free_cell: true, ends_on: berlinDate(30) });
    await addPlayer(gameId, await signIn(page, 'Anna'));
    await page.reload();
    await expect(entry(page, 'Skiurlaub 2027')).toContainText('In Vorbereitung · 5×5');
    await expect(entry(page, 'Skiurlaub 2027')).not.toContainText('Du leitest');
    await openGame(page, 'Skiurlaub 2027');
    for (const label of [
      'Titel',
      'Größe',
      'Freifeld in der Mitte',
      'Jeder bekommt eine eigene Anordnung',
      'Mitspieler sehen die Aufgaben schon vor dem Start',
      'Enddatum (freiwillig)',
    ]) {
      await expect(page.getByLabel(label), label).toBeDisabled();
    }
    for (const label of ['Keiner', 'Foto', 'Video', 'Bestätigung'] as const) {
      await expect(proof(page, label), label).toBeDisabled();
    }
    await expect(page.getByLabel('Freifeld in der Mitte')).toBeChecked();
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Enddatum entfernen' })).toHaveCount(0);
  });

  test('V3, N4 nach dem Start: nur Titel und Enddatum änderbar, kein Löschen', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await startGame(await createGameFor(tomId));
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await expect(page.getByLabel('Titel')).toBeEnabled();
    await expect(page.getByLabel('Enddatum (freiwillig)')).toBeEnabled();
    for (const label of [
      'Größe',
      'Freifeld in der Mitte',
      'Jeder bekommt eine eigene Anordnung',
      'Mitspieler sehen die Aufgaben schon vor dem Start',
    ]) {
      await expect(page.getByLabel(label), label).toBeDisabled();
    }
    for (const label of ['Keiner', 'Foto', 'Video', 'Bestätigung'] as const) {
      await expect(proof(page, label), label).toBeDisabled();
    }
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toHaveCount(0);
  });

  test('nach dem Ende ist nichts mehr änderbar', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await endGame(await createGameFor(tomId));
    await page.reload();
    await expect(entry(page, 'Skiurlaub 2027')).toContainText('Beendet · 5×5 · Du leitest');
    await openGame(page, 'Skiurlaub 2027');
    await expect(page.getByLabel('Titel')).toBeDisabled();
    await expect(page.getByLabel('Enddatum (freiwillig)')).toBeDisabled();
  });

  test('V4 leerer oder zu langer Titel: Meldung, nichts gespeichert, Eingabe bleibt', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('alert')).toHaveText('Bitte gib einen Titel ein.');
    await page.getByLabel('Titel').fill('x'.repeat(61));
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('alert')).toHaveText('Der Titel darf höchstens 60 Zeichen haben.');
    await expect(page.getByLabel('Titel')).toHaveValue('x'.repeat(61));
    expect(await gamesOf(tomId)).toEqual([]);

    // Auch beim Ändern eines bestehenden Spiels.
    await page.getByLabel('Titel').fill('Skiurlaub 2027');
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeVisible();
    await fillAndLeave(page, 'Titel', '');
    await expect(page.getByRole('alert')).toHaveText('Bitte gib einen Titel ein.');
    expect((await gamesOf(tomId))[0]?.title).toBe('Skiurlaub 2027');
  });

  test('V5 Enddatum heute oder früher: Meldung, nichts gespeichert', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await page.getByLabel('Enddatum (freiwillig)').fill(berlinDate(0));
    await expect(page.getByRole('alert')).toHaveText('Das Enddatum muss in der Zukunft liegen.');
    await page.getByLabel('Enddatum (freiwillig)').fill(berlinDate(-3));
    await expect(page.getByRole('alert')).toHaveText('Das Enddatum muss in der Zukunft liegen.');
    expect((await gamesOf(tomId))[0]?.ends_on).toBeNull();
  });
});

test.describe('mehrere Nachweise (Nachtrag vom 05.12.2026)', () => {
  test('N1–N3 Häkchen: „Foto“ nimmt „Keiner“ weg, „Bestätigung“ kommt dazu, „Keiner“ nimmt alle weg; sofort gespeichert', async ({
    page,
  }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    expect(await checkedProofs(page)).toEqual(['Keiner']);
    await proof(page, 'Foto').check();
    await expect.poll(() => checkedProofs(page)).toEqual(['Foto']);
    await proof(page, 'Bestätigung').check();
    await expect.poll(() => checkedProofs(page)).toEqual(['Foto', 'Bestätigung']);
    await expect.poll(async () => (await gamesOf(tomId))[0]?.default_proof_types).toEqual(['photo', 'confirmation']);
    await proof(page, 'Keiner').check();
    await expect.poll(() => checkedProofs(page)).toEqual(['Keiner']);
    await expect.poll(async () => (await gamesOf(tomId))[0]?.default_proof_types).toEqual(['none']);
  });

  test('N7 das letzte Häkchen wegnehmen: „Keiner“ ist wieder angehakt', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId, { default_proof_types: ['photo'] });
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await proof(page, 'Foto').uncheck();
    await expect.poll(() => checkedProofs(page)).toEqual(['Keiner']);
    await expect.poll(async () => (await gamesOf(tomId))[0]?.default_proof_types).toEqual(['none']);
  });

  test('N8 ohne Netz: Meldung, die Häkchen springen auf den gespeicherten Stand zurück', async ({ page, context }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await context.setOffline(true);
    // Antippen statt check(): Das Häkchen springt so schnell zurück, dass check() das als Fehlschlag wertet.
    await proof(page, 'Video').click();
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await expect.poll(() => checkedProofs(page)).toEqual(['Keiner']);
    await context.setOffline(false);
    expect((await gamesOf(tomId))[0]?.default_proof_types).toEqual(['none']);
  });
});

test.describe('Grenzfälle', () => {
  test('G1 von 5×5 mit Freifeld auf 4×4: Freifeld aus und ausgegraut, auch gespeichert', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId, { free_cell: true });
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await expect(page.getByLabel('Freifeld in der Mitte')).toBeChecked();
    await page.getByLabel('Größe').selectOption('4');
    await expect(page.getByLabel('Freifeld in der Mitte')).not.toBeChecked();
    await expect(page.getByLabel('Freifeld in der Mitte')).toBeDisabled();
    await expect(page.getByText('Nötig sind 16 Aufgaben.')).toBeVisible();
    await expect.poll(async () => (await gamesOf(tomId))[0]).toMatchObject({ size: 4, free_cell: false });
  });

  test('G3 ohne Netz anlegen: Meldung, das Eingetippte bleibt; danach entsteht das Spiel genau einmal', async ({
    page,
    context,
  }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.getByLabel('Titel').fill('Skiurlaub 2027');
    await page.getByLabel('Größe').selectOption('6');
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await expect(page.getByLabel('Titel')).toHaveValue('Skiurlaub 2027');
    await expect(page.getByLabel('Größe')).toHaveValue('6');
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Spiel anlegen' }).click();
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeVisible();
    expect(await gamesOf(tomId)).toHaveLength(1);
  });

  test('ohne Netz ändern: Meldung, der Titel bleibt stehen', async ({ page, context }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await context.setOffline(true);
    await fillAndLeave(page, 'Titel', 'Ohne Netz getippt');
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await expect(page.getByLabel('Titel')).toHaveValue('Ohne Netz getippt');
    await context.setOffline(false);
  });

  test('ohne Netz „Meine Spiele“ öffnen: Meldung mit „Nochmal versuchen“', async ({ page, context }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.getByRole('button', { name: 'Name ändern' }).click();
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
    await expect(entry(page, 'Skiurlaub 2027')).toBeVisible();
  });

  test('G4 doppelt getippt auf „Spiel anlegen“: das Spiel entsteht nur einmal', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.getByLabel('Titel').fill('Skiurlaub 2027');
    await page.getByRole('button', { name: 'Spiel anlegen' }).dblclick();
    await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeVisible();
    expect(await gamesOf(tomId)).toHaveLength(1);
  });

  test('nach einem gescheiterten Speichern führt „Zurück“ wieder zu „Meine Spiele“ (Prüfung B1)', async ({
    page,
    context,
  }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await context.setOffline(true);
    await proof(page, 'Video').click();
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(entry(page, 'Skiurlaub 2027')).toBeVisible();
  });

  test('ohne Netz getippter Titel wird bei „Zurück“ mit Netz gespeichert (Prüfung B1)', async ({ page, context }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await context.setOffline(true);
    await fillAndLeave(page, 'Titel', 'Skiurlaub 2028');
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(entry(page, 'Skiurlaub 2028')).toBeVisible();
    expect((await gamesOf(tomId))[0]?.title).toBe('Skiurlaub 2028');
  });

  test('„Zurück“ direkt aus dem Titelfeld speichert den Titel (Prüfung V1)', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await createGameFor(tomId);
    await page.reload();
    await openGame(page, 'Skiurlaub 2027');
    await page.getByLabel('Titel').fill('Skiurlaub 2028');
    // Nur das Antippen, ohne dass das Titelfeld vorher verlassen wird, wie es Safari auf dem iPhone tun kann.
    await page.getByRole('button', { name: 'Zurück' }).dispatchEvent('click');
    await expect(entry(page, 'Skiurlaub 2028')).toBeVisible();
    expect((await gamesOf(tomId))[0]?.title).toBe('Skiurlaub 2028');
  });

  test.describe(() => {
    // Ohne Service Worker, weil Playwright sonst die Anfragen der Seite nicht abfangen kann.
    test.use({ serviceWorkers: 'block' });

    test('scheitert die zweite von zwei schnellen Änderungen, zeigt der Schalter den gespeicherten Stand (Prüfung V2)', async ({
      page,
    }) => {
      const tomId = await signIn(page, 'Tom');
      await createGameFor(tomId);
      await page.reload();
      await openGame(page, 'Skiurlaub 2027');
      let saves = 0;
      await page.route((url) => url.pathname.endsWith('/rest/v1/games'), async (route) => {
        if (route.request().method() !== 'PATCH') return route.continue();
        saves += 1;
        if (saves === 1) {
          // Das erste Speichern kommt an, aber langsam; das zweite geht im Funkloch verloren.
          await new Promise((resolve) => setTimeout(resolve, 1000));
          return route.continue();
        }
        return route.abort('internetdisconnected');
      });
      const freeCell = page.getByLabel('Freifeld in der Mitte');
      await freeCell.click();
      await freeCell.click();
      await expect(page.getByRole('alert')).toBeVisible();
      await expect.poll(async () => (await gamesOf(tomId))[0]?.free_cell).toBe(true);
      await expect(freeCell).toBeChecked();
    });
  });

  test('„Zurück“ beim neuen Spiel legt nichts an', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.getByLabel('Titel').fill('Doch nicht');
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByText(EMPTY)).toBeVisible();
    expect(await gamesOf(tomId)).toEqual([]);
  });
});
