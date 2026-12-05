// Anmeldung mit Code oder Link und Anzeigename (Issue #3, Szenarien S1–S6 und S11–S17), in iPhone-Größe mit
// WebKit gegen die lokale Supabase. Alle Personen und Adressen sind erfunden.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import pg from 'pg';
import { anonymousClient, createAccount, latestMail, localSupabase, mailsTo, uniqueEmail } from '../support/local-supabase';

const WRONG_CODE = 'Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.';
const TOO_SOON = 'Gerade wurde schon ein Code verschickt. Versuch es in einer Minute noch einmal.';

/** Die lokale Supabase verschickt je Adresse höchstens eine Mail pro Sekunde (im Betrieb: pro Minute). */
const waitForNextMailAllowed = () => new Promise((resolve) => setTimeout(resolve, 1100));
const NAME_QUESTION = 'Wie sollen dich die anderen nennen?';

/** Ein weiteres Gerät derselben Person, z. B. ein iPad oder ein Mac. */
async function otherDevice(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 844 } });
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function requestCode(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('Deine Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Code schicken' }).click();
  await expect(page.getByText(`Wir haben dir einen Code an ${email} geschickt.`)).toBeVisible();
}

async function enterCode(page: Page, code: string) {
  await page.getByLabel('Code', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

/** Anmelden mit dem Code aus der neuesten Mail; `mailsBefore` zählt die Mails, die schon da waren. */
async function signIn(page: Page, email: string, mailsBefore = 0) {
  await requestCode(page, email);
  const mail = await latestMail(email, mailsBefore + 1);
  await enterCode(page, mail.code);
  return mail;
}

async function chooseName(page: Page, name: string) {
  await page.getByLabel(NAME_QUESTION).fill(name);
  await page.getByRole('button', { name: 'Weiter' }).click();
}

const hello = (page: Page, name: string) => page.getByRole('heading', { name: `Hallo ${name}`, exact: true });

test.describe('erlaubt', () => {
  test('S1 Anna meldet sich zum ersten Mal mit Code an und wählt ihren Namen', async ({ page, baseURL }) => {
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    await expectNoSideScroll(page);

    const mail = await latestMail(email);
    expect(mail.subject).toBe(`Dein Pisten-Bingo-Code: ${mail.code}`);
    // Die Textfassung der Mail markiert den fett gedruckten Code mit Sternchen.
    expect(mail.text.replaceAll('*', '')).toContain(`Dein Code für Pisten-Bingo lautet ${mail.code}. Er gilt eine Stunde.`);
    expect(mail.text).toContain('Wenn du das nicht warst, ignoriere diese Mail.');
    expect(mail.link.startsWith(`${baseURL}/?token_hash=`)).toBe(true);

    await enterCode(page, mail.code);
    await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
    await expectNoSideScroll(page);
    await chooseName(page, 'Anna ⛷️');

    await expect(hello(page, 'Anna ⛷️')).toBeVisible();
    // Seit #32 steht hier „Meine Spiele“; ohne Spiele der Hinweis dazu.
    await expect(page.getByText('Noch keine Spiele. Leg eins an oder lass dich einladen.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Name ändern' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
    await expectNoSideScroll(page);
  });

  test('S2 Ben mit bestehendem Konto wird auf einem neuen Handy nicht nach dem Namen gefragt', async ({ page }) => {
    const email = uniqueEmail('ben');
    await createAccount(email, 'Ben');
    await signIn(page, email);
    await expect(hello(page, 'Ben')).toBeVisible();
    await expect(page.getByLabel(NAME_QUESTION)).toHaveCount(0);
  });

  test('S3 Carla tippt im Browser eines anderen Geräts auf den Link und ist ohne Code angemeldet', async ({ page, browser }) => {
    const email = uniqueEmail('carla');
    await createAccount(email, 'Carla');
    await requestCode(page, email);
    const mail = await latestMail(email);

    const mac = await otherDevice(browser);
    const macPage = await mac.newPage();
    await macPage.goto(mail.link);
    await expect(hello(macPage, 'Carla')).toBeVisible();
    await expect(macPage).toHaveURL(/\/$/);
    await mac.close();
  });

  test('S3 ein neues Konto meldet sich über den Link an und wird nach dem Namen gefragt', async ({ page }) => {
    const email = uniqueEmail('dora');
    await requestCode(page, email);
    await page.goto((await latestMail(email)).link);
    await chooseName(page, 'Dora');
    await expect(hello(page, 'Dora')).toBeVisible();
  });

  test('S4 Anna ist zwei Wochen später weiterhin angemeldet', async ({ page }) => {
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    await signIn(page, email);
    await expect(hello(page, 'Anna')).toBeVisible();

    await page.clock.install({ time: Date.now() + 14 * 24 * 60 * 60 * 1000 });
    await page.reload();
    await expect(hello(page, 'Anna')).toBeVisible();
  });

  test('S5 Anna ändert ihren Namen', async ({ page }) => {
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    await signIn(page, email);
    await page.getByRole('button', { name: 'Name ändern' }).click();
    await expect(page.getByLabel(NAME_QUESTION)).toHaveValue('Anna');
    await page.getByLabel(NAME_QUESTION).fill('Anna die Schnelle');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(hello(page, 'Anna die Schnelle')).toBeVisible();
    await page.reload();
    await expect(hello(page, 'Anna die Schnelle')).toBeVisible();
  });

  test('S6 Abmelden gilt nur für das eine Gerät', async ({ page, browser }) => {
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    const ipad = await otherDevice(browser);
    const ipadPage = await ipad.newPage();
    await signIn(ipadPage, email);
    await expect(hello(ipadPage, 'Anna')).toBeVisible();

    await waitForNextMailAllowed();
    await signIn(page, email, 1);
    await expect(hello(page, 'Anna')).toBeVisible();
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page.getByLabel('Deine Mail-Adresse')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Deine Mail-Adresse')).toBeVisible();

    await ipadPage.reload();
    await expect(hello(ipadPage, 'Anna')).toBeVisible();
    await ipad.close();
  });
});

test.describe('Grenzfälle', () => {
  test('S11 falscher Code: Meldung, Anna bleibt abgemeldet', async ({ page }) => {
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    const { code } = await latestMail(email);
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
    await enterCode(page, wrong);
    await expect(page.getByText(WRONG_CODE)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(NAME_QUESTION)).toHaveCount(0);
    await expect(page.getByText(/^Hallo/)).toHaveCount(0);
  });

  test('S12 ein Code, der älter als eine Stunde ist, gilt nicht mehr', async ({ page }) => {
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    const { code } = await latestMail(email);
    const db = new pg.Client({ connectionString: localSupabase().DB_URL });
    await db.connect();
    try {
      await db.query(
        `update auth.users set confirmation_sent_at = now() - interval '61 minutes',
           recovery_sent_at = now() - interval '61 minutes' where email = $1`,
        [email],
      );
      await db.query(
        `update auth.one_time_tokens set created_at = now() - interval '61 minutes'
           where user_id = (select id from auth.users where email = $1)`,
        [email],
      );
    } finally {
      await db.end();
    }
    await enterCode(page, code);
    await expect(page.getByText(WRONG_CODE)).toBeVisible();
  });

  test('S12 ein schon benutzter Link gilt nicht noch einmal', async ({ page, browser }) => {
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    await requestCode(page, email);
    const { link } = await latestMail(email);
    await page.goto(link);
    await expect(hello(page, 'Anna')).toBeVisible();

    const other = await otherDevice(browser);
    const otherPage = await other.newPage();
    await otherPage.goto(link);
    await expect(otherPage.getByText(WRONG_CODE)).toBeVisible();
    await expect(otherPage.getByLabel('Deine Mail-Adresse')).toBeVisible();
    await other.close();
  });

  test('S12 ein schon benutzter Code gilt nicht noch einmal', async ({ page }) => {
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    const { code } = await signIn(page, email);
    await expect(hello(page, 'Anna')).toBeVisible();
    const { error } = await anonymousClient().auth.verifyOtp({ email, token: code, type: 'email' });
    expect(error).not.toBeNull();
  });

  test('S13 „Neuen Code schicken“ geht erst nach 60 Sekunden', async ({ page }) => {
    await page.clock.install();
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    await latestMail(email);
    const resend = page.getByRole('button', { name: /Neuen Code schicken/ });
    await expect(resend).toBeDisabled();
    await expect(resend).toContainText(/\d+ s/);

    await page.clock.fastForward(59_000);
    await expect(resend).toBeDisabled();
    await page.clock.fastForward(1_000);
    await expect(resend).toBeEnabled();
    await waitForNextMailAllowed();
    await resend.click();
    await latestMail(email, 2);
    await expect(resend).toBeDisabled();
  });

  test('zweites Gerät fordert direkt danach einen Code an: Hinweis statt Fehler', async ({ page, browser }) => {
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    const ipad = await otherDevice(browser);
    const ipadPage = await ipad.newPage();
    await ipadPage.goto('/');
    await ipadPage.getByLabel('Deine Mail-Adresse').fill(email);
    await ipadPage.getByRole('button', { name: 'Code schicken' }).click();
    await expect(ipadPage.getByText(TOO_SOON)).toBeVisible();
    await ipad.close();
  });

  test('unerwarteter Fehler: allgemeine Meldung mit kurzem technischen Hinweis', async ({ browser }) => {
    // Ohne Service Worker, weil Playwright Anfragen einer von ihm gesteuerten Seite nicht zuverlässig abfängt.
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' });
    const page = await context.newPage();
    // Antwort wie von einer falschen Adresse; der Kopfeintrag ist nötig, weil die Datenbank unter einer anderen Adresse läuft.
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    await page.route(/\/auth\/v1\/otp/, (route) =>
      route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 204, headers: cors })
        : route.fulfill({ status: 404, body: '{}', headers: cors }),
    );
    await page.goto('/');
    await page.getByLabel('Deine Mail-Adresse').fill('anna@example.org');
    await page.getByRole('button', { name: 'Code schicken' }).click();
    await expect(page.getByText('Das hat nicht geklappt. Versuch es gleich noch einmal.')).toBeVisible();
    await expect(page.getByText('Technischer Hinweis: 404')).toBeVisible();
    await context.close();
  });

  test('S14 unvollständige Mail-Adresse: Meldung, keine Mail', async ({ page }) => {
    const otpRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/auth/v1/otp')) otpRequests.push(request.url());
    });
    await page.goto('/');
    await page.getByLabel('Deine Mail-Adresse').fill('anna@');
    await page.getByRole('button', { name: 'Code schicken' }).click();
    await expect(page.getByText('Bitte gib eine gültige Mail-Adresse ein.')).toBeVisible();
    expect(otpRequests).toEqual([]);
  });

  test('S15 zu kurzer oder zu langer Name wird nicht gespeichert, Leerzeichen am Rand fallen weg', async ({ page }) => {
    const email = uniqueEmail('anna');
    await signIn(page, email);
    for (const name of ['A', 'a'.repeat(21)]) {
      await chooseName(page, name);
      await expect(page.getByText('Der Name muss 2 bis 20 Zeichen lang sein.')).toBeVisible();
      await page.reload();
      await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
    }
    await chooseName(page, ' Anna ');
    await expect(hello(page, 'Anna')).toBeVisible();
  });

  test('S16 ohne Netz: Meldung, die Eingabe bleibt stehen', async ({ page, context }) => {
    await page.goto('/');
    await page.getByLabel('Deine Mail-Adresse').fill('anna@example.org');
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Code schicken' }).click();
    await expect(page.getByText('Keine Verbindung. Versuch es gleich noch einmal.')).toBeVisible();
    await expect(page.getByLabel('Deine Mail-Adresse')).toHaveValue('anna@example.org');
    await context.setOffline(false);
  });

  test('S17 App nach dem Code und vor dem Namen geschlossen: wieder nach dem Namen gefragt, ohne neuen Code', async ({ page }) => {
    const email = uniqueEmail('anna');
    await signIn(page, email);
    await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
    expect(await mailsTo(email)).toHaveLength(1);
    await chooseName(page, 'Anna');
    await expect(hello(page, 'Anna')).toBeVisible();
  });
});

test.describe('Funde der unabhängigen Prüfung', () => {
  test('ohne Verbindung nach langer Pause: Hinweis statt Mail-Feld, danach wieder angemeldet', async ({ browser }) => {
    test.setTimeout(120_000);
    // Ohne Service Worker, weil Playwright Anfragen einer von ihm gesteuerten Seite nicht zuverlässig abfängt.
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' });
    const page = await context.newPage();
    const email = uniqueEmail('anna');
    await createAccount(email, 'Anna');
    await signIn(page, email);
    await expect(hello(page, 'Anna')).toBeVisible();

    // Zwei Stunden später, die Anmeldung muss erneuert werden, aber die Datenbank ist nicht erreichbar.
    await page.clock.install({ time: Date.now() + 2 * 60 * 60 * 1000 });
    const database = new URL(localSupabase().API_URL).host;
    await page.route((url) => url.host === database, (route) => route.abort('internetdisconnected'));
    await page.reload();
    await expect(page.getByText('Keine Verbindung. Versuch es gleich noch einmal.')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByLabel('Deine Mail-Adresse')).toHaveCount(0);

    await page.unrouteAll();
    await page.getByRole('button', { name: 'Nochmal versuchen' }).click();
    await expect(hello(page, 'Anna')).toBeVisible({ timeout: 30_000 });
    await context.close();
  });

  test('S12 alter Link auf demselben Gerät nach erneutem Code: Meldung erscheint', async ({ page }) => {
    await page.clock.install();
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    const first = await latestMail(email);
    await page.clock.fastForward(61_000);
    await waitForNextMailAllowed();
    await page.getByRole('button', { name: /Neuen Code schicken/ }).click();
    await latestMail(email, 2);

    await page.goto(first.link);
    await expect(page.getByText(WRONG_CODE)).toBeVisible();
    await expect(page.getByText(/^Hallo/)).toHaveCount(0);
  });
});

test.describe('Bedienung', () => {
  test('die Code-Seite bleibt nach dem Wechsel in die Mail-App und zurück erhalten', async ({ page }) => {
    const email = uniqueEmail('anna');
    await requestCode(page, email);
    await page.reload();
    await expect(page.getByText(`Wir haben dir einen Code an ${email} geschickt.`)).toBeVisible();
    await enterCode(page, (await latestMail(email)).code);
    await expect(page.getByLabel(NAME_QUESTION)).toBeVisible();
  });

  test('„Andere Mail-Adresse“ führt zurück zur Startseite', async ({ page }) => {
    await requestCode(page, uniqueEmail('anna'));
    await page.getByRole('button', { name: 'Andere Mail-Adresse' }).click();
    await expect(page.getByLabel('Deine Mail-Adresse')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Deine Mail-Adresse')).toBeVisible();
  });
});
