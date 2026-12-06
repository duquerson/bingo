// Brett füllen (Issue #33, Szenarien B1–B9, V6, V8–V10, G5–G8, M1–M6, M9, M10), in iPhone-Größe mit WebKit gegen
// die lokale Supabase. Tom, Anna und alle Adressen und Aufgaben sind erfunden.
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  addPlayer,
  addTasks,
  adminClient,
  createAccount,
  createGameFor,
  fullBoard,
  latestMail,
  startGame,
  uniqueEmail,
  type TaskRow,
} from '../support/local-supabase';

const OFFLINE = 'Keine Verbindung. Versuch es gleich noch einmal.';
const LIFT: TaskRow = { row_index: 0, column_index: 0, text: 'Als Erster am Lift', proof_types: ['confirmation'] };
const GLÜHWEIN: TaskRow = { row_index: 2, column_index: 2, text: 'Glühwein getrunken', proof_types: ['none'] };
const KOPFSTAND: TaskRow = { row_index: 0, column_index: 2, text: 'Kopfstand mit Skiern', proof_types: ['photo', 'confirmation'] };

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

/** Tom meldet sich an und öffnet sein Spiel mit diesen Einstellungen und Aufgaben. Liefert die Kennung des Spiels. */
async function openTomsGame(page: Page, fields: Record<string, unknown> = {}, tasks: TaskRow[] = []): Promise<string> {
  const tomId = await signIn(page, 'Tom');
  const gameId = await createGameFor(tomId, fields);
  await addTasks(gameId, tasks);
  await openGame(page);
  return gameId;
}

async function openGame(page: Page, title = 'Skiurlaub 2027') {
  await page.reload();
  await page.getByRole('listitem').filter({ hasText: title }).getByRole('button').click();
  await expect(page.getByTestId('brett')).toBeVisible();
}

/** Ein Feld des Bretts, nach seiner Nummer (von oben links zeilenweise ab 1). */
const cell = (page: Page, number: number) => page.getByRole('button', { name: new RegExp(`^Feld ${number}:`) });

/** Das Fenster eines Felds. */
const dialog = (page: Page, number: number) => page.getByRole('dialog', { name: `Feld ${number}` });

/** Ein Häkchen für den Nachweis im Fenster. */
const proof = (window: Locator, label: 'Keiner' | 'Foto' | 'Video' | 'Bestätigung') =>
  window.getByRole('group', { name: 'Nachweis' }).getByLabel(label, { exact: true });

async function checkedProofs(window: Locator) {
  const checked: string[] = [];
  for (const label of ['Keiner', 'Foto', 'Video', 'Bestätigung'] as const) {
    if (await proof(window, label).isChecked()) checked.push(label);
  }
  return checked;
}

async function tasksOf(gameId: string) {
  const { data } = await adminClient()
    .from('tasks')
    .select('row_index, column_index, text, keyword, proof_types')
    .eq('game_id', gameId)
    .order('row_index', { nullsFirst: false })
    .order('column_index')
    .order('text');
  return data ?? [];
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('erlaubt', () => {
  test('B1 Tom füllt Feld 1, hakt „Bestätigung“ an, „Speichern und weiter“ öffnet Feld 2', async ({ page }) => {
    const gameId = await openTomsGame(page);
    await cell(page, 1).click();
    const window = dialog(page, 1);
    await window.getByLabel('Aufgabe').fill('Als Erster am Lift');
    await proof(window, 'Bestätigung').check();
    await window.getByRole('button', { name: 'Speichern und weiter' }).click();
    await expect(dialog(page, 2)).toBeVisible();
    await expect(dialog(page, 2).getByLabel('Aufgabe')).toHaveValue('');
    expect(await tasksOf(gameId)).toEqual([
      { row_index: 0, column_index: 0, text: 'Als Erster am Lift', keyword: null, proof_types: ['confirmation'] },
    ]);
    await dialog(page, 2).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(cell(page, 1)).toContainText('Als Erster am Lift');
    await expect(cell(page, 1).getByRole('img', { name: 'Nachweis: Bestätigung' })).toBeVisible();
  });

  test('B2, M1 ein neues Feld bekommt die Voreinstellung; auf dem Feld stehen beide Zeichen', async ({ page }) => {
    const gameId = await openTomsGame(page, { default_proof_types: ['photo', 'confirmation'] });
    await cell(page, 3).click();
    const window = dialog(page, 3);
    expect(await checkedProofs(window)).toEqual(['Foto', 'Bestätigung']);
    await window.getByLabel('Aufgabe').fill('Kopfstand mit Skiern');
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    const icons = cell(page, 3).getByRole('img', { name: 'Nachweis: Foto oder Bestätigung' });
    await expect(icons).toBeVisible();
    await expect(icons.locator('svg')).toHaveCount(2);
    expect((await tasksOf(gameId))[0]?.proof_types).toEqual(['photo', 'confirmation']);
  });

  test('M2, M3, M9 Häkchen im Fenster: Video dazu, dann „Keiner“, das letzte weg ergibt „Keiner“', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, [KOPFSTAND]);
    await cell(page, 3).click();
    let window = dialog(page, 3);
    expect(await checkedProofs(window)).toEqual(['Foto', 'Bestätigung']);
    await proof(window, 'Video').check();
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    const three = cell(page, 3).getByRole('img', { name: 'Nachweis: Foto, Video oder Bestätigung' });
    await expect(three.locator('svg')).toHaveCount(3);
    expect((await tasksOf(gameId))[0]?.proof_types).toEqual(['photo', 'video', 'confirmation']);

    await cell(page, 3).click();
    window = dialog(page, 3);
    await proof(window, 'Keiner').check();
    expect(await checkedProofs(window)).toEqual(['Keiner']);
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    await expect(cell(page, 3).getByRole('img')).toHaveCount(0);
    expect((await tasksOf(gameId))[0]?.proof_types).toEqual(['none']);

    await cell(page, 3).click();
    await proof(window, 'Foto').check();
    expect(await checkedProofs(window)).toEqual(['Foto']);
    await proof(window, 'Foto').uncheck();
    expect(await checkedProofs(window)).toEqual(['Keiner']);
  });

  test('B3 bei 6×6 schlägt das Fenster das erste Wort als Stichwort vor, Tom ändert es', async ({ page }) => {
    const gameId = await openTomsGame(page, { size: 6 });
    await cell(page, 1).click();
    const window = dialog(page, 1);
    await window.getByLabel('Aufgabe').fill('Als Erster am Lift');
    await expect(window.getByLabel('Stichwort')).toHaveValue('Als');
    await window.getByLabel('Stichwort').fill('Lift');
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    expect((await tasksOf(gameId))[0]).toMatchObject({ text: 'Als Erster am Lift', keyword: 'Lift' });
    // Bei 6×6 zeigt das Feld beim Füllen das Stichwort.
    await expect(cell(page, 1)).toContainText('Lift');
  });

  test('bis 5×5 hat das Fenster kein Stichwort', async ({ page }) => {
    await openTomsGame(page);
    await cell(page, 1).click();
    await expect(dialog(page, 1).getByLabel('Aufgabe')).toBeVisible();
    await expect(dialog(page, 1).getByLabel('Stichwort')).toHaveCount(0);
  });

  test('B4, M4 Tauschen: Feld 1 mit der Mitte; Text und Zeichen wandern mit', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, [{ ...LIFT, proof_types: ['photo', 'confirmation'] }, GLÜHWEIN]);
    await cell(page, 1).click();
    await dialog(page, 1).getByRole('button', { name: 'Tauschen' }).click();
    await expect(page.getByText('Tippe das Feld an, mit dem getauscht werden soll.')).toBeVisible();
    await cell(page, 13).click();
    await expect(page.getByText('Tippe das Feld an, mit dem getauscht werden soll.')).toBeHidden();
    await expect(cell(page, 1)).toContainText('Glühwein getrunken');
    await expect(cell(page, 1).getByRole('img')).toHaveCount(0);
    await expect(cell(page, 13)).toContainText('Als Erster am Lift');
    await expect(cell(page, 13).getByRole('img', { name: 'Nachweis: Foto oder Bestätigung' })).toBeVisible();
    expect(await tasksOf(gameId)).toMatchObject([
      { row_index: 0, column_index: 0, text: 'Glühwein getrunken', proof_types: ['none'] },
      { row_index: 2, column_index: 2, text: 'Als Erster am Lift', proof_types: ['photo', 'confirmation'] },
    ]);
  });

  test('B5 volles 5×5 auf 4×4: 9 Aufgaben unter „Nicht mehr auf dem Brett“, zurück auf 5×5 zurückholen', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, fullBoard(5, { keyword: false }));
    await page.getByLabel('Größe').selectOption('4');
    const parked = page.getByRole('list', { name: 'Nicht mehr auf dem Brett' }).getByRole('listitem');
    await expect(parked).toHaveCount(9);
    await expect(parked.first()).toContainText('Aufgabe 5');
    // Kein leeres Feld: Zurückholen geht noch nicht.
    await expect(parked.first().getByRole('button', { name: 'Zurückholen' })).toBeDisabled();

    await page.getByLabel('Größe').selectOption('5');
    await expect(page.getByText('Noch 9 Felder ohne Aufgabe')).toBeVisible();
    await parked.filter({ hasText: 'Aufgabe 25' }).getByRole('button', { name: 'Zurückholen' }).click();
    await expect(parked).toHaveCount(8);
    await expect(page.getByText('Noch 8 Felder ohne Aufgabe')).toBeVisible();
    await expect.poll(async () => (await tasksOf(gameId)).filter((task) => task.row_index === null)).toHaveLength(8);
    expect(await tasksOf(gameId)).toHaveLength(25);
  });

  test('G5 Freifeld zuschalten, während die Mitte eine Aufgabe hat', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, [LIFT, GLÜHWEIN]);
    await page.getByLabel('Freifeld in der Mitte').check();
    const parked = page.getByRole('list', { name: 'Nicht mehr auf dem Brett' }).getByRole('listitem');
    await expect(parked).toHaveText([/Glühwein getrunken/]);
    await expect(page.getByTestId('brett').getByText('Frei', { exact: true })).toBeVisible();
    await expect.poll(async () => (await tasksOf(gameId)).find((task) => task.text === 'Glühwein getrunken')?.row_index).toBeNull();
  });

  test('B6, G8 „Noch … Felder ohne Aufgabe“; bei 6×6 zählt ein Feld ohne Stichwort mit', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, fullBoard(5, { keyword: false }).slice(3));
    await expect(page.getByText('Noch 3 Felder ohne Aufgabe')).toBeVisible();
    await cell(page, 1).click();
    await dialog(page, 1).getByLabel('Aufgabe').fill('Als Erster am Lift');
    await dialog(page, 1).getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(page.getByText('Noch 2 Felder ohne Aufgabe')).toBeVisible();

    const tomId = (await adminClient().from('games').select('creator_id').eq('id', gameId).single()).data!.creator_id as string;
    const tasks = fullBoard(6);
    tasks[0] = { ...tasks[0]!, keyword: null };
    await addTasks(await createGameFor(tomId, { title: 'Hüttenabend', size: 6 }), tasks);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await openGame(page, 'Hüttenabend');
    await expect(page.getByText('Noch 1 Feld ohne Aufgabe')).toBeVisible();
  });

  test('B7 gleiche Aufgabe: Hinweis auf das andere Feld, gespeichert wird trotzdem', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, [{ ...GLÜHWEIN, row_index: 1, column_index: 1 }]);
    await cell(page, 1).click();
    const window = dialog(page, 1);
    await window.getByLabel('Aufgabe').fill(' glühwein Getrunken ');
    await expect(window.getByText('Steht schon auf Feld 7.')).toBeVisible();
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    expect(await tasksOf(gameId)).toHaveLength(2);
  });

  test('Feld leeren: das Feld ist wieder leer', async ({ page }) => {
    const gameId = await openTomsGame(page, {}, [LIFT]);
    await cell(page, 1).click();
    await dialog(page, 1).getByRole('button', { name: 'Feld leeren' }).click();
    await expect(dialog(page, 1)).toBeHidden();
    await expect(cell(page, 1)).not.toContainText('Als Erster am Lift');
    expect(await tasksOf(gameId)).toEqual([]);
  });

  test('das Freifeld zeigt „Frei“ und lässt sich nicht bearbeiten', async ({ page }) => {
    await openTomsGame(page, { free_cell: true });
    const cells = page.getByTestId('brett').locator('[data-cell]');
    await expect(cells).toHaveCount(25);
    await expect(cells.nth(12)).toHaveText('Frei');
    await expect(cell(page, 13)).toHaveCount(0);
    await expect(page.getByText('Noch 24 Felder ohne Aufgabe')).toBeVisible();
  });

  test('B8, V10 nach dem Start: nur Text und Stichwort änderbar, nicht leer', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    // Ohne eigene Anordnung bleibt die Aufgabe auf Feld 15 (Toms Brett nach dem Start, #6).
    const gameId = await createGameFor(tomId, { size: 6, shuffle_per_player: false });
    await addTasks(gameId, [{ ...GLÜHWEIN, text: 'Gluhwein getrunken', keyword: 'Gluhwein' }]);
    await startGame(gameId);
    await openGame(page);
    await expect(page.getByText(/Felder? ohne Aufgabe/)).toHaveCount(0);
    // Seit #6 öffnet ein Tipp die Karte des Felds; korrigiert wird von dort aus.
    await cell(page, 15).click();
    await dialog(page, 15).getByRole('button', { name: 'Aufgabe korrigieren' }).click();
    const window = dialog(page, 15);
    for (const label of ['Keiner', 'Foto', 'Video', 'Bestätigung'] as const) {
      await expect(proof(window, label), label).toBeDisabled();
    }
    await expect(window.getByRole('button', { name: 'Tauschen' })).toHaveCount(0);
    await expect(window.getByRole('button', { name: 'Feld leeren' })).toHaveCount(0);
    await window.getByLabel('Aufgabe').fill('');
    await expect(window.getByRole('button', { name: 'Speichern', exact: true })).toBeDisabled();
    await window.getByLabel('Aufgabe').fill('Glühwein getrunken');
    // Auch das Stichwort darf nach dem Start nicht leer werden (unabhängige Prüfung, Befund 1).
    await window.getByLabel('Stichwort').fill('');
    await expect(window.getByRole('button', { name: 'Speichern', exact: true })).toBeDisabled();
    await window.getByLabel('Stichwort').fill('Glühwein');
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    expect((await tasksOf(gameId))[0]).toMatchObject({ text: 'Glühwein getrunken', keyword: 'Glühwein' });
    // Ein leeres Feld lässt sich nach dem Start nicht mehr füllen.
    await expect(cell(page, 1)).toBeDisabled();
  });
  test('nach dem Start springt „Speichern und weiter“ zum nächsten gefüllten Feld', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { shuffle_per_player: false });
    await addTasks(gameId, [LIFT, KOPFSTAND]);
    await startGame(gameId);
    await openGame(page);
    await cell(page, 1).click();
    await dialog(page, 1).getByRole('button', { name: 'Aufgabe korrigieren' }).click();
    await dialog(page, 1).getByRole('button', { name: 'Speichern und weiter' }).click();
    await expect(dialog(page, 3).getByLabel('Aufgabe')).toHaveValue('Kopfstand mit Skiern');
  });
});

test.describe('verboten', () => {
  test('V9 zu lange Aufgabe oder zu langes Stichwort: Meldung, nichts gespeichert, Eingabe bleibt', async ({ page }) => {
    const gameId = await openTomsGame(page, { size: 7 });
    await cell(page, 1).click();
    const window = dialog(page, 1);
    await window.getByLabel('Aufgabe').fill('x'.repeat(121));
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window.getByRole('alert')).toHaveText('Die Aufgabe darf höchstens 120 Zeichen haben.');
    await expect(window.getByLabel('Aufgabe')).toHaveValue('x'.repeat(121));
    await window.getByLabel('Aufgabe').fill('Als Erster am Lift');
    await window.getByLabel('Stichwort').fill('Liftschlange1');
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window.getByRole('alert')).toHaveText('Das Stichwort darf höchstens 12 Zeichen haben.');
    await expect(window.getByLabel('Stichwort')).toHaveValue('Liftschlange1');
    expect(await tasksOf(gameId)).toEqual([]);
  });

  test('V6 Schalter aus: Anna sieht vor dem Start nur „Tom bereitet das Brett noch vor.“', async ({ page }) => {
    const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
    const gameId = await createGameFor(tomId);
    await addTasks(gameId, [LIFT]);
    await addPlayer(gameId, await signIn(page, 'Anna'));
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await expect(page.getByText('Tom bereitet das Brett noch vor.')).toBeVisible();
    await expect(page.getByTestId('brett')).toHaveCount(0);
    await expect(page.getByText('Als Erster am Lift')).toHaveCount(0);
  });

  test('B9, M6 Schalter an: Anna sieht das Brett mit den Zeichen und liest ein Feld, ändern kann sie nichts', async ({
    page,
  }) => {
    const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
    const gameId = await createGameFor(tomId, { tasks_visible_before_start: true });
    await addTasks(gameId, [LIFT, KOPFSTAND]);
    await addPlayer(gameId, await signIn(page, 'Anna'));
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await expect(cell(page, 3).getByRole('img', { name: 'Nachweis: Foto oder Bestätigung' })).toBeVisible();
    await expect(page.getByText(/Felder? ohne Aufgabe/)).toHaveCount(0);
    await cell(page, 3).click();
    const window = dialog(page, 3);
    await expect(window.getByText('Kopfstand mit Skiern')).toBeVisible();
    await expect(window.getByText('Nachweis: Foto oder Bestätigung')).toBeVisible();
    await expect(window.getByRole('textbox')).toHaveCount(0);
    await expect(window.getByRole('checkbox')).toHaveCount(0);
    await expect(window.getByRole('button', { name: /Speichern|Tauschen|Feld leeren/ })).toHaveCount(0);
    await window.getByRole('button', { name: 'Schließen' }).click();
    await expect(window).toBeHidden();
    // Leere Felder lassen sich nicht antippen.
    await expect(cell(page, 2)).toBeDisabled();
  });
});

test.describe('Grenzfälle', () => {
  test('G6, M10 ohne Netz speichern: Meldung, Text und Häkchen bleiben im Fenster', async ({ page, context }) => {
    const gameId = await openTomsGame(page, {}, [KOPFSTAND]);
    await cell(page, 3).click();
    const window = dialog(page, 3);
    await window.getByLabel('Aufgabe').fill('Kopfstand mit Skiern am Gipfel');
    await proof(window, 'Video').check();
    await context.setOffline(true);
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window.getByRole('alert')).toHaveText(OFFLINE);
    await expect(window.getByLabel('Aufgabe')).toHaveValue('Kopfstand mit Skiern am Gipfel');
    expect(await checkedProofs(window)).toEqual(['Foto', 'Video', 'Bestätigung']);
    await context.setOffline(false);
    expect((await tasksOf(gameId))[0]).toMatchObject({ text: 'Kopfstand mit Skiern', proof_types: ['photo', 'confirmation'] });
    await window.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(window).toBeHidden();
    expect((await tasksOf(gameId))[0]).toMatchObject({
      text: 'Kopfstand mit Skiern am Gipfel',
      proof_types: ['photo', 'video', 'confirmation'],
    });
  });

  test('G7 7×7 lässt sich ohne Zoomen antippen, auch mit drei Zeichen in einem Feld', async ({ page }) => {
    const tasks = fullBoard(7).map((task) => ({ ...task, proof_types: ['photo', 'video', 'confirmation'] }));
    await openTomsGame(page, { size: 7 }, tasks);
    await expectNoSideScroll(page);
    const cells = page.getByTestId('brett').locator('[data-cell]');
    await expect(cells).toHaveCount(49);
    for (const box of await Promise.all((await cells.all()).map((element) => element.boundingBox()))) {
      // 44 Punkte empfiehlt Apple als kleinste Fläche zum Antippen.
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    // Die drei Zeichen stehen ganz im Feld.
    const box = (await cell(page, 49).boundingBox())!;
    const icons = (await cell(page, 49).getByRole('img').boundingBox())!;
    expect(icons.x).toBeGreaterThanOrEqual(box.x);
    expect(icons.x + icons.width).toBeLessThanOrEqual(box.x + box.width);
    await cell(page, 49).click();
    await expect(dialog(page, 49)).toBeVisible();
  });
});
