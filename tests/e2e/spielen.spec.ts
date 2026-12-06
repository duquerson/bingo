// Spiel starten und Felder ohne Nachweis abhaken (Issue #6, Szenarien S1, S4–S8, V14, V15, V17, G7–G9, G11), in
// iPhone-Größe mit WebKit gegen die lokale Supabase. Tom, Anna, Ben, alle Adressen und Aufgaben sind erfunden.
import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import {
  addPlayer,
  addTasks,
  adminClient,
  berlinDate,
  createAccount,
  createGameFor,
  endGame,
  fullBoard,
  latestMail,
  localSupabase,
  startGame,
  uniqueEmail,
  type TaskRow,
} from '../support/local-supabase';

const OFFLINE = 'Keine Verbindung. Versuch es gleich noch einmal.';
const GLÜHWEIN = 'Glühwein getrunken';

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

async function openGame(page: Page) {
  await page.reload();
  await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
  await expect(page.getByTestId('brett')).toBeVisible();
}

/** Ein volles 5×5-Brett; Feld 7 ist „Glühwein getrunken“. */
function board(size = 5, change: (task: TaskRow, index: number) => TaskRow = (task) => task): TaskRow[] {
  return fullBoard(size).map((task, index) => change(index === 6 ? { ...task, text: GLÜHWEIN, keyword: 'Glühwein' } : task, index));
}

/** Ein Feld des Bretts nach seiner Aufgabe (bei gemischtem Brett ist die Nummer zufällig). */
const cellWith = (page: Page, text: string) => page.getByTestId('brett').getByRole('button', { name: new RegExp(text) });

/** Die offene Karte eines Felds. */
const card = (page: Page) => page.getByRole('dialog');

/** Anna spielt in Toms gestartetem Spiel mit; liefert die Kennungen. */
async function annaInRunningGame(
  page: Page,
  fields: Record<string, unknown> = {},
  tasks: TaskRow[] = board(),
): Promise<{ gameId: string; annaId: string; tomId: string }> {
  const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
  const gameId = await createGameFor(tomId, fields);
  await addTasks(gameId, tasks);
  const annaId = await signIn(page, 'Anna');
  await addPlayer(gameId, annaId);
  await startGame(gameId);
  await openGame(page);
  return { gameId, annaId, tomId };
}

/** Hakt für jemanden direkt in der Datenbank ab, als hätte er es auf seinem Handy getan. */
async function checkFor(gameId: string, userId: string, text: string) {
  const { data } = await adminClient().from('tasks').select('id').eq('game_id', gameId).eq('text', text).single();
  const { error } = await adminClient()
    .from('board_cells')
    .update({ checked_at: new Date().toISOString() })
    .eq('game_id', gameId)
    .eq('user_id', userId)
    .eq('task_id', (data as { id: string }).id);
  if (error) throw error;
}

async function startedAt(gameId: string): Promise<string | null> {
  const { data } = await adminClient().from('games').select('started_at').eq('id', gameId).single();
  return (data as { started_at: string | null }).started_at;
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('starten', () => {
  test('S1 Tom startet mit Rückfrage; „Abbrechen“ ändert nichts, danach steht sein Brett mit Zähler', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, fullBoard(3));
    await openGame(page);
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    const question = page.getByRole('dialog');
    await expect(question).toContainText(
      '‚Skiurlaub 2027‘ starten? Danach lassen sich nur noch die Texte der Aufgaben korrigieren.',
    );
    await expect(question).not.toContainText('Nicht mehr auf dem Brett');
    await question.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(question).toBeHidden();
    expect(await startedAt(gameId)).toBeNull();
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Starten' }).click();
    await expect(page.getByText('0 von 9 erledigt')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toHaveCount(0);
    expect(await startedAt(gameId)).not.toBeNull();
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' })).toContainText('Läuft');
  });

  test('G11 die Rückfrage nennt Aufgaben unter „Nicht mehr auf dem Brett“', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, [
      ...fullBoard(3),
      { row_index: null, column_index: null, text: 'Übrig 1' },
      { row_index: null, column_index: null, text: 'Übrig 2' },
    ]);
    await openGame(page);
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    await expect(page.getByRole('dialog')).toContainText(
      '2 Aufgaben unter ‚Nicht mehr auf dem Brett‘ kommen nicht ins Spiel.',
    );
    await page.getByRole('dialog').getByRole('button', { name: 'Starten' }).click();
    await expect(page.getByText('0 von 9 erledigt')).toBeVisible();
    await expect(page.getByText('Übrig 1')).toHaveCount(0);
  });

  test('V14 solange Felder leer sind, steht der Hinweis statt „Spiel starten“', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, fullBoard(3).slice(3));
    await openGame(page);
    await expect(page.getByText('Noch 3 Felder ohne Aufgabe')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toHaveCount(0);
  });

  test('G8 Enddatum schon vorbei: Meldung, nicht gestartet', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, fullBoard(3));
    const client = new pg.Client({ connectionString: localSupabase().DB_URL });
    await client.connect();
    await client.query('begin');
    await client.query('set local session_replication_role = replica');
    await client.query('update public.games set ends_on = $2 where id = $1', [gameId, berlinDate(-1)]);
    await client.query('commit');
    await client.end();
    await openGame(page);
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    await expect(page.getByRole('alert')).toHaveText('Das Enddatum ist schon vorbei. Wähle ein neues.');
    expect(await startedAt(gameId)).toBeNull();
  });

  test('G7 ohne Netz beim Starten: Meldung, nicht gestartet', async ({ page, context }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId, { size: 3 });
    await addTasks(gameId, fullBoard(3));
    await openGame(page);
    await page.getByRole('button', { name: 'Spiel starten' }).click();
    await context.setOffline(true);
    await page.getByRole('dialog').getByRole('button', { name: 'Starten' }).click();
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    expect(await startedAt(gameId)).toBeNull();
  });
});

test.describe('abhaken', () => {
  test('S4 Anna tippt ein Feld an, dann „Erledigt“: abgehakt, „1 von 25 erledigt“', async ({ page }) => {
    await annaInRunningGame(page);
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
    await cellWith(page, GLÜHWEIN).click();
    await expect(card(page)).toContainText(GLÜHWEIN);
    await expect(card(page)).toContainText('Nachweis: keiner');
    await card(page).getByRole('button', { name: 'Erledigt' }).click();
    await expect(card(page)).toBeHidden();
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
    await expect(cellWith(page, GLÜHWEIN)).toHaveAccessibleName(/erledigt/);
    // Der Haken ist gespeichert, nicht nur angezeigt.
    await openGame(page);
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
  });

  test('S5 „Doch nicht erledigt“ mit Rückfrage; „Abbrechen“ lässt den Haken stehen', async ({ page }) => {
    const { gameId, annaId } = await annaInRunningGame(page);
    await checkFor(gameId, annaId, GLÜHWEIN);
    await openGame(page);
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
    await cellWith(page, GLÜHWEIN).click();
    await expect(card(page)).toContainText('Erledigt');
    await card(page).getByRole('button', { name: 'Doch nicht erledigt' }).click();
    await expect(card(page)).toContainText('Haken bei ‚Glühwein getrunken‘ zurücknehmen?');
    await card(page).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
    await card(page).getByRole('button', { name: 'Doch nicht erledigt' }).click();
    await card(page).getByRole('button', { name: 'Zurücknehmen' }).click();
    await expect(card(page)).toBeHidden();
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
  });

  test('G7 ohne Netz bei „Erledigt“: Meldung, das Feld bleibt offen', async ({ page, context }) => {
    await annaInRunningGame(page);
    await cellWith(page, GLÜHWEIN).click();
    await context.setOffline(true);
    await card(page).getByRole('button', { name: 'Erledigt' }).click();
    await expect(card(page).getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    await card(page).getByRole('button', { name: 'Schließen' }).click();
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
  });

  test('G7 ohne Netz bei „Doch nicht erledigt“: Meldung, der Haken bleibt', async ({ page, context }) => {
    const { gameId, annaId } = await annaInRunningGame(page);
    await checkFor(gameId, annaId, GLÜHWEIN);
    await openGame(page);
    await cellWith(page, GLÜHWEIN).click();
    await card(page).getByRole('button', { name: 'Doch nicht erledigt' }).click();
    await context.setOffline(true);
    await card(page).getByRole('button', { name: 'Zurücknehmen' }).click();
    await expect(card(page).getByRole('alert')).toHaveText(OFFLINE);
    await context.setOffline(false);
    await openGame(page);
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
  });

  test('V17 ein Feld mit Foto zeigt Aufgabe und Nachweis, ohne Knopf zum Abhaken', async ({ page }) => {
    await annaInRunningGame(page, {}, board(5, (task, index) => (index === 6 ? { ...task, proof_types: ['photo'] } : task)));
    await cellWith(page, GLÜHWEIN).click();
    await expect(card(page)).toContainText('Nachweis: Foto');
    await expect(card(page).getByRole('button', { name: 'Erledigt' })).toHaveCount(0);
  });

  test('G9 das Freifeld zeigt „Frei“, ist erledigt und lässt sich nicht zurücknehmen', async ({ page }) => {
    await annaInRunningGame(page, { free_cell: true }, fullBoard(5, { freeCell: true }));
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
    await page.getByTestId('brett').getByRole('button', { name: /Frei/ }).click();
    await expect(card(page)).toContainText('Freifeld – von Anfang an erledigt.');
    await expect(card(page).getByRole('button', { name: 'Doch nicht erledigt' })).toHaveCount(0);
  });

  test('S6 bei 7×7 zeigt das Feld das Stichwort, die Karte die ganze Aufgabe; das Brett passt ohne Zoomen', async ({
    page,
  }) => {
    await annaInRunningGame(
      page,
      { size: 7 },
      fullBoard(7).map((task, index) => (index === 0 ? { ...task, text: 'Als Erster am Lift', keyword: 'Lift' } : task)),
    );
    const lift = cellWith(page, 'Lift');
    await expect(lift).toContainText('Lift');
    await expect(lift).not.toContainText('Als Erster');
    await expectNoSideScroll(page);
    const box = await lift.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    await lift.click();
    await expect(card(page)).toContainText('Als Erster am Lift');
  });

  test('V15 nach dem Spielende zeigt die Karte „Das Spiel ist vorbei.“ statt der Knöpfe', async ({ page }) => {
    const { gameId } = await annaInRunningGame(page);
    await endGame(gameId);
    await openGame(page);
    await cellWith(page, GLÜHWEIN).click();
    await expect(card(page)).toContainText('Das Spiel ist vorbei.');
    await expect(card(page).getByRole('button', { name: 'Erledigt' })).toHaveCount(0);
  });
});

test.describe('Bretter der anderen und Korrekturen', () => {
  test('S7 Anna tippt in der Mitspielerliste auf Ben: „Brett von Ben“ mit seinen Haken, nur lesend', async ({ page }) => {
    const { gameId } = await annaInRunningGame(page);
    const benId = await createAccount(uniqueEmail('ben'), 'Ben');
    await addPlayer(gameId, benId);
    await checkFor(gameId, benId, GLÜHWEIN);
    await openGame(page);
    await page.getByRole('list', { name: 'Mitspieler' }).getByRole('button', { name: 'Ben' }).click();
    await expect(page.getByRole('heading', { name: 'Brett von Ben' })).toBeVisible();
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
    await cellWith(page, GLÜHWEIN).click();
    await expect(card(page)).toContainText(GLÜHWEIN);
    await expect(card(page).getByRole('button')).toHaveText(['Schließen']);
    await card(page).getByRole('button', { name: 'Schließen' }).click();
    // Stand beim Zurückkehren in die App: Ben hakt inzwischen noch etwas ab.
    await checkFor(gameId, benId, 'Aufgabe 1');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByText('2 von 25 erledigt')).toBeVisible();
    await page.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
  });

  test('Anna hat das Spiel vor dem Start offen; Tom startet: beim Zurückkehren in die App sieht sie ihr Brett', async ({
    page,
  }) => {
    const tomId = await createAccount(uniqueEmail('tom'), 'Tom');
    const gameId = await createGameFor(tomId);
    await addTasks(gameId, board());
    await addPlayer(gameId, await signIn(page, 'Anna'));
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'Skiurlaub 2027' }).getByRole('button').click();
    await expect(page.getByText('Tom bereitet das Brett noch vor.')).toBeVisible();
    await startGame(gameId);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
  });

  test('ohne Netz beim Zurückkehren in die App: Meldung mit „Nochmal versuchen“, das Brett bleibt stehen', async ({
    page,
    context,
  }) => {
    await annaInRunningGame(page);
    await context.setOffline(true);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('alert')).toHaveText(OFFLINE);
    await expect(page.getByText('0 von 25 erledigt')).toBeVisible();
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('S8 Tom korrigiert eine Aufgabe über die Karte; sein Haken bleibt', async ({ page }) => {
    const tomId = await signIn(page, 'Tom');
    const gameId = await createGameFor(tomId);
    await addTasks(gameId, board());
    await startGame(gameId);
    await checkFor(gameId, tomId, GLÜHWEIN);
    await openGame(page);
    await cellWith(page, GLÜHWEIN).click();
    await card(page).getByRole('button', { name: 'Aufgabe korrigieren' }).click();
    await card(page).getByLabel('Aufgabe').fill('Glühwein mit Schuss getrunken');
    await card(page).getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(card(page)).toBeHidden();
    await expect(cellWith(page, 'Glühwein mit Schuss')).toHaveAccessibleName(/erledigt/);
    await expect(page.getByText('1 von 25 erledigt')).toBeVisible();
  });
});
