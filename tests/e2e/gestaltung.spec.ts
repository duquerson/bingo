// Erscheinungsbild im Vereinsstil und Name „Pisten-Bingo“ (Issue #38, NFA-05, Szenarien S1–S6, V1–V3, G1–G3),
// in iPhone-Größe mit WebKit gegen die lokale Supabase. Alle Personen und Adressen sind erfunden.
import { devices, expect, test, type Page } from '@playwright/test';
import {
  addTasks,
  createAccount,
  createGameFor,
  fullBoard,
  latestMail,
  localSupabase,
  startGame,
  uniqueEmail,
} from '../support/local-supabase';

// Farben aus dem Issue, wie der Browser sie meldet. Absichtlich ausgeschrieben: geprüft wird gegen das Issue.
const VIOLET = 'rgb(97, 107, 249)';
const NAVY = 'rgb(30, 32, 80)';
const WHITE = 'rgb(255, 255, 255)';
const CARD_DARK = 'rgb(44, 47, 107)';
const LIGHT_BACKGROUNDS = ['rgb(245, 246, 255)', 'rgb(201, 203, 245)'];
const NAME_QUESTION = 'Wie sollen dich die anderen nennen?';

/** Hintergrundfarbe des ersten Elements ab `selector` aufwärts, das eine eigene, deckende Hintergrundfarbe hat. */
function backgroundOf(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((start) => {
    for (let element: Element | null = start; element; element = element.parentElement) {
      const color = getComputedStyle(element).backgroundColor;
      if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
    }
    return getComputedStyle(document.documentElement).backgroundColor;
  });
}

/**
 * Lesbarkeit nach WCAG AA (V1): Jeder sichtbare Text und jedes Eingabefeld hat genug Kontrast zu seinem Hintergrund,
 * 4,5 : 1, große Schrift (ab 24 px oder ab 18,66 px fett) 3 : 1. Ausgegraute Knöpfe sind nach WCAG ausgenommen.
 * Liefert die Stellen, die das nicht schaffen.
 */
function contrastProblems(page: Page) {
  return page.evaluate(() => {
    const parse = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = ([r, g, b]: number[]) => {
      const [R, G, B] = [r!, g!, b!].map((value) => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * R! + 0.7152 * G! + 0.0722 * B!;
    };
    const background = (start: Element) => {
      for (let element: Element | null = start; element; element = element.parentElement) {
        const color = parse(getComputedStyle(element).backgroundColor);
        if (color.length === 3 || (color.length === 4 && color[3] === 1)) return color;
      }
      return [255, 255, 255];
    };
    const problems: string[] = [];
    const elements = [...document.querySelectorAll('body *')].filter((element) => {
      const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim() !== '');
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible = box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.opacity !== '0';
      return (hasText || element instanceof HTMLInputElement) && visible && !(element as HTMLButtonElement).disabled;
    });
    for (const element of elements) {
      const style = getComputedStyle(element);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const [a, b] = [luminance(parse(style.color)), luminance(background(element))];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < (large ? 3 : 4.5)) {
        problems.push(`${element.tagName} „${element.textContent!.trim().slice(0, 40)}“: ${ratio.toFixed(2)}`);
      }
    }
    return problems;
  });
}

/** Gegen die sichtbare Breite: `innerWidth` wächst auf dem Handy mit zu breitem Inhalt mit (unabhängige Prüfung, B2). */
async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Startseite → Code-Seite → (ohne Namen) Namensseite. Liefert die Mail-Adresse. */
async function reachCodePage(page: Page, email = uniqueEmail('anna')) {
  await page.goto('/');
  await page.getByLabel('Deine Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Code schicken' }).click();
  await expect(page.getByLabel('Code', { exact: true })).toBeVisible();
  return email;
}

async function signIn(page: Page, displayName?: string) {
  const email = uniqueEmail('anna');
  const id = await createAccount(email, displayName);
  await reachCodePage(page, email);
  await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  return id;
}

/**
 * Seiten aus #32 nacheinander: „Meine Spiele“ mit Spielen, „Neues Spiel“ mit Meldung, Einstellungen vor und nach dem
 * Start. `check` prüft jede davon.
 */
async function visitGamePages(page: Page, userId: string, check: (where: string) => Promise<void>) {
  // Fast 60 Zeichen, damit ein langer Titel geprüft ist.
  const title = 'Skiurlaub am Arlberg mit einem recht langen Titel zum Prüfen';
  await createGameFor(userId, { title, free_cell: true, ends_on: '2099-03-12' });
  await startGame(await createGameFor(userId, { title: 'Läuft schon' }));
  await page.reload();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await check('Meine Spiele');
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await page.getByRole('button', { name: 'Spiel anlegen' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await check('Neues Spiel mit Meldung');
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('listitem').filter({ hasText: title }).getByRole('button').click();
  await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeVisible();
  await check('Einstellungen vor dem Start');
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Läuft schon' }).getByRole('button').click();
  await expect(page.getByLabel('Titel')).toBeVisible();
  await check('Einstellungen nach dem Start');
}

/** Blauviolette Seite mit Bergkette als unterem Abschluss, die keinen Knopf und kein Feld verdeckt (S1, S2, G3). */
async function expectBrandPage(page: Page) {
  expect(await backgroundOf(page, 'main')).toBe(VIOLET);
  const mountains = page.getByTestId('bergkette');
  await expect(mountains).toBeVisible();
  const mountainsTop = (await mountains.boundingBox())!.y;
  for (const control of await page.locator('main button, main input').all()) {
    const box = (await control.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(mountainsTop);
  }
  for (const input of await page.locator('main input').all()) {
    expect(await input.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(WHITE);
  }
}

test.describe('erlaubt', () => {
  test('S1 Anna öffnet die App: blauviolett, Logo, „Pisten-Bingo“ in Anton, Bergkette unten', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Pisten-Bingo');
    const title = page.getByRole('heading', { level: 1, name: 'Pisten-Bingo' });
    await expect(title).toBeVisible();
    expect(await title.evaluate((element) => getComputedStyle(element).fontFamily)).toMatch(/^"?Anton"?,/);
    const logo = page.getByRole('img', { name: 'SC Piste & Prosecco' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', '/logo.svg');
    expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expectBrandPage(page);
  });

  test('S2 Anna meldet sich an: Code- und Namensseite blauviolett, Felder weiß', async ({ page }) => {
    const email = uniqueEmail('anna');
    await createAccount(email);
    await reachCodePage(page, email);
    await expectBrandPage(page);
    await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
    await expectBrandPage(page);
    // Überschriften in Anton, auch die Frage auf der Karte (unabhängige Prüfung, B3).
    const question = page.getByRole('heading', { level: 1, name: NAME_QUESTION });
    expect(await question.evaluate((element) => getComputedStyle(element).fontFamily)).toMatch(/^"?Anton"?,/);
  });

  test('Arbeitsbildschirm hell: blauvioletter Kopf, heller Grund, weiße Karten', async ({ page }) => {
    await signIn(page, 'Anna');
    await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
    expect(await backgroundOf(page, 'header')).toBe(VIOLET);
    await expect(page.getByRole('banner')).toContainText('Pisten-Bingo');
    expect(LIGHT_BACKGROUNDS).toContain(await backgroundOf(page, 'main'));
    expect(await backgroundOf(page, 'main :text("Noch keine Spiele. Leg eins an oder lass dich einladen.")')).toBe(WHITE);
    expect(await page.getByRole('heading', { name: 'Hallo Anna' }).evaluate((h) => getComputedStyle(h).color)).toBe(NAVY);
  });
});

test.describe('S3 dunkle Darstellung folgt dem iPhone', () => {
  test.use({ colorScheme: 'dark' });

  test('Startseite bleibt blauviolett', async ({ page }) => {
    await page.goto('/');
    await expectBrandPage(page);
  });

  test('Arbeitsbildschirm nachtblau, Karten dunkel, Schrift weiß', async ({ page }) => {
    await signIn(page, 'Anna');
    await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
    expect(await backgroundOf(page, 'header')).toBe(VIOLET);
    expect(await backgroundOf(page, 'main')).toBe(NAVY);
    expect(await backgroundOf(page, 'main :text("Noch keine Spiele. Leg eins an oder lass dich einladen.")')).toBe(CARD_DARK);
    expect(await page.getByText('Noch keine Spiele. Leg eins an oder lass dich einladen.').evaluate((p) => getComputedStyle(p).color)).toBe(WHITE);
  });
});

test('S4 App-Symbol: weißer Berg auf Blauviolett, in allen erzeugten Größen', async ({ page }) => {
  await page.goto('/');
  for (const file of ['/icon-192.png', '/icon-512.png', '/apple-touch-icon.png']) {
    const pixels = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const at = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3).join(',');
      // Ecke oben links: Hintergrund. Unten in der Mitte: der Berg.
      return { corner: at(2, 2), mountain: at(image.width / 2, image.height * 0.8) };
    }, file);
    expect(pixels.corner, file).toBe('97,107,249');
    expect(pixels.mountain, file).toBe('255,255,255');
  }
});

test.describe('verboten', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`V1 kein Text unter der Mindest-Lesbarkeit (${colorScheme === 'light' ? 'hell' : 'dunkel'})`, () => {
      test.use({ colorScheme });

      test('Startseite mit Meldung, Code-Seite', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Code schicken' }).click();
        await expect(page.getByRole('alert')).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
        await reachCodePage(page);
        await page.getByLabel('Code', { exact: true }).fill('000000');
        await page.getByRole('button', { name: 'Anmelden' }).click();
        await expect(page.getByRole('alert')).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
      });

      test('Namensseite mit Meldung, Startseite nach der Anmeldung, Name ändern', async ({ page }) => {
        await signIn(page);
        await page.getByLabel(NAME_QUESTION).fill('A');
        await page.getByRole('button', { name: 'Weiter' }).click();
        await expect(page.getByRole('alert')).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
        await page.getByLabel(NAME_QUESTION).fill('Anna');
        await page.getByRole('button', { name: 'Weiter' }).click();
        await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
        await page.getByRole('button', { name: 'Name ändern' }).click();
        await expect(page.getByRole('button', { name: 'Abbrechen' })).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
      });

      test('Meine Spiele, Neues Spiel, Einstellungen eines Spiels (#32)', async ({ page }) => {
        const id = await signIn(page, 'Anna');
        await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
        await visitGamePages(page, id, async (where) => expect(await contrastProblems(page), where).toEqual([]));
      });
    });
  }

  test('V2 die App fragt nur die eigene Adresse und Supabase an, Anton kommt von der eigenen Adresse', async ({
    page,
    baseURL,
  }) => {
    const allowed = new Set([new URL(baseURL!).origin, new URL(localSupabase().API_URL).origin]);
    const foreign: string[] = [];
    const fonts: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (!allowed.has(url.origin)) foreign.push(request.url());
      if (request.resourceType() === 'font') fonts.push(request.url());
    });
    await signIn(page);
    await page.getByLabel(NAME_QUESTION).fill('Anna');
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
    // Der Kopf „Pisten-Bingo“ steht in Anton; der Browser lädt die Schrift, sobald er sie zum ersten Mal braucht.
    await expect.poll(() => page.evaluate(() => document.fonts.check('16px Anton'))).toBe(true);
    expect(foreign).toEqual([]);
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) expect(new URL(font).origin).toBe(new URL(baseURL!).origin);
  });
});

test.describe('Grenzfälle', () => {
  test('G1 bis Anton geladen ist, steht der Text in der Systemschrift', async ({ page }) => {
    // Wie ohne Netz und ohne Zwischenspeicher: Die Schrift kommt nie an.
    await page.route(/\.(woff2?|ttf)(\?.*)?$/, (route) => route.abort());
    await page.goto('/');
    const title = page.getByRole('heading', { level: 1, name: 'Pisten-Bingo' });
    await expect(title).toBeVisible();
    // Entscheidend ist „swap“: Der Browser zeigt sofort die Ersatzschrift aus der Liste, statt den Text unsichtbar zu
    // lassen. Ob der Text gerade sichtbar ist, lässt sich im Test nicht zuverlässig messen (unabhängige Prüfung, B4).
    const display = await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('Anton')).map((f) => f.display));
    expect(display.length).toBeGreaterThan(0);
    for (const value of display) expect(value).toBe('swap');
  });

});

/**
 * G2: Bei großer Schrift aus den iPhone-Einstellungen (bis 200 %) ragt nichts aus Karten und Knöpfen, und die Seite
 * scrollt nicht waagerecht. Die App rechnet alle Schriftgrößen von der Grundschrift aus.
 */
async function expectNothingEscapes(page: Page, where: string) {
  for (const size of ['100%', '200%']) {
    await page.evaluate((value) => (document.documentElement.style.fontSize = value), size);
    await expectNoSideScroll(page);
    const escaped = await page.evaluate(() =>
      [...document.querySelectorAll('main *, header *, footer *')]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          const parent = element.parentElement!.getBoundingClientRect();
          const outside = box.left < parent.left - 1 || box.right > parent.right + 1;
          // Text, der breiter ist als sein Knopf oder seine Karte, ändert deren Rand nicht, nur ihre Inhaltsbreite.
          const textTooWide = element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).overflowX === 'visible';
          return box.width > 0 && (outside || textTooWide);
        })
        .map((element) => `${element.tagName} „${element.textContent!.slice(0, 30)}“`),
    );
    expect(escaped, `${where}, ${size}`).toEqual([]);
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
}

test.describe('G2 langer Name und große Schrift brechen nicht aus Karten und Knöpfen aus', () => {
  for (const viewport of [{ width: 390, height: 844 }, devices['iPhone SE'].viewport]) {
    test(`${viewport.width} Punkte breit, alle Seiten`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const email = uniqueEmail('anna');
      const userId = await createAccount(email);
      await page.goto('/');
      await expectNothingEscapes(page, 'Startseite');
      await reachCodePage(page, email);
      await expectNothingEscapes(page, 'Code');
      await page.getByLabel('Code', { exact: true }).fill((await latestMail(email)).code);
      await page.getByRole('button', { name: 'Anmelden' }).click();
      await page.getByLabel(NAME_QUESTION).fill('A');
      await page.getByRole('button', { name: 'Weiter' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await expectNothingEscapes(page, 'Name');
      await page.getByLabel(NAME_QUESTION).fill('WWWWWWWWWWWWWWWWWWWW');
      await page.getByRole('button', { name: 'Weiter' }).click();
      await expect(page.getByRole('heading', { name: /^Hallo W+$/ })).toBeVisible();
      await expectNothingEscapes(page, 'Startseite nach der Anmeldung');
      await visitGamePages(page, userId, (where) => expectNothingEscapes(page, where));
    });
  }
});

test.describe('G3 iPhone SE', () => {
  // Kleinstes iPhone, das Safari noch aktuell hält (320 × 568 Punkte).
  test.use({ viewport: devices['iPhone SE'].viewport });

  test('Startseite ohne waagerechtes Scrollen, die Bergkette verdeckt keinen Knopf', async ({ page }) => {
    await page.goto('/');
    await expectNoSideScroll(page);
    await expectBrandPage(page);
  });
});

/**
 * Brett beim Füllen (#33): ein 7×7 mit langen Aufgaben, Stichwörtern und drei Zeichen je Feld, dazu das Fenster eines
 * Felds und „Nicht mehr auf dem Brett“. `check` prüft jeden dieser Stände.
 */
async function visitBoard(page: Page, userId: string, check: (where: string) => Promise<void>) {
  const long = 'Einmal mit dem allerletzten Sessellift ganz nach oben fahren und dort ein Gipfelfoto machen, mit Brille';
  const tasks = fullBoard(7).map((task) => ({ ...task, text: long, keyword: 'Gipfelfoto12', proof_types: ['photo', 'video', 'confirmation'] }));
  const gameId = await createGameFor(userId, { title: 'Brett', size: 7 });
  await addTasks(gameId, [...tasks.slice(1), { row_index: null, column_index: null, text: long }]);
  await page.reload();
  await page.getByRole('listitem').filter({ hasText: 'Brett' }).getByRole('button').click();
  await expect(page.getByTestId('brett')).toBeVisible();
  await check('Brett 7×7 beim Füllen');
  await page.getByRole('button', { name: /^Feld 2:/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await check('Fenster eines Felds');
}

test.describe('Brett füllen (#33)', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(colorScheme === 'light' ? 'hell' : 'dunkel', () => {
      test.use({ colorScheme });

      test('V1 kein Text unter der Mindest-Lesbarkeit', async ({ page }) => {
        const id = await signIn(page, 'Anna');
        await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
        await visitBoard(page, id, async (where) => expect(await contrastProblems(page), where).toEqual([]));
      });
    });
  }

  for (const viewport of [{ width: 390, height: 844 }, devices['iPhone SE'].viewport]) {
    test(`G2 große Schrift bricht nicht aus, ${viewport.width} Punkte breit`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const id = await signIn(page, 'Anna');
      await expect(page.getByRole('heading', { name: 'Hallo Anna', exact: true })).toBeVisible();
      await visitBoard(page, id, (where) => expectNothingEscapes(page, where));
    });
  }
});
