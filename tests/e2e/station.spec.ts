import { expect, test, type Page } from '@playwright/test';
import { SITES } from '../../src/game/data';
import { newStation, type Station } from '../../src/game/station';

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

const button = (page: Page, name: RegExp) => page.getByRole('button', { name });

async function resume(page: Page, change: (s: Station) => void) {
  const s = newStation(1);
  s.eventAt = 1e9;
  s.cards = [];
  change(s);
  await page.addInitScript((data) => {
    if (!localStorage.getItem('90-south.stanica')) localStorage.setItem('90-south.stanica', data);
  }, JSON.stringify(s));
  await page.goto('/');
  await expect(page.locator('.build img')).toHaveCount(9);
}

/** Rozrastená stanica na posúdenie vzhľadu. */
const grown = (s: Station) => {
  s.material = 120;
  s.time = 5;
  Object.assign(s.sites, { cache: 'done', wreck: 'done', shard: 'done', anomaly: 'found' });
  s.diary = ['cache', 'wreck', 'shard', 'anomaly'];
  const add = (type: Station['buildings'][number]['type'], x: number, z: number) =>
    s.buildings.push({ id: s.nextId++, type, x, z, built: 1, wear: 0, on: true });
  add('mast', 16, 26);
  add('lab', 20, 15);
  add('habitat', 21, 28);
  add('habitat', 25, 28);
  add('garage', 27, 25);
  add('generator', 24, 16);
  add('turbine', 14, 19);
  add('workshop', 17, 17);
};

test('postaví vysielač a pošle vozidlo za signálom', async ({ page }) => {
  await resume(page, (s) => (s.scan = 0.97));
  await page.screenshot({ path: 'test-results/start.png' });
  await button(page, /Vysielač/).click();
  const { width, height } = page.viewportSize()!;
  // Najprv na veliteľstvo, to sa nesmie dať.
  await page.mouse.click(width / 2 - 20, height / 2 - 60);
  await expect(page.getByRole('alert')).toContainText('voľné');
  await page.mouse.move(width / 2 + 60, height / 2 + 130, { steps: 3 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/ghost.png' });
  await page.mouse.click(width / 2 + 60, height / 2 + 130);
  await expect(page.getByText('Stavia sa vysielač')).toBeVisible();
  await button(page, /Trojnásobná/).click();
  await button(page, /Slabý signál/).click({ timeout: 20_000 });
  await expect(page.getByText('Vozidlo je na ceste')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/drive.png' });
});

test('nález končí rozborom a pauza zastaví čas', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.sites.anomaly = 'hidden';
    s.sites.shard = 'busy';
    s.diary = ['cache', 'wreck'];
    s.samples = ['shard'];
    s.analysis = 0.6;
  });
  await button(page, /Pauza/).click();
  const bar = page.locator('progress');
  const value = await bar.getAttribute('value');
  await page.waitForTimeout(700);
  expect(await bar.getAttribute('value')).toBe(value);
  await button(page, /Trojnásobná/).click();
  await expect(page.getByRole('heading', { name: 'Kus kovu' })).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/story.png' });
  // Escape rozhodnutie nesmie preskočiť.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await button(page, /Zapojiť ho do siete/).click();
  await expect(page.getByRole('heading', { name: 'Všetko ukazuje na jedno miesto' })).toBeVisible();
  await button(page, /Pripraviť vrt/).click();
  await expect(button(page, /Anomália/)).toBeVisible();
  await expect(page.locator('.stat').nth(2)).toContainText('/19');
});

test('vrt odhalí, čo leží pod ľadom', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
    });
    s.drilled = 0.995;
    s.layer = 2;
    s.fuel = 90;
    s.trust = 11;
    s.diary.push('knock', 'slow');
  });
  await expect(page.getByText('Našli sme to')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'test-results/disc.png' });
  await expect(page.getByRole('heading', { name: 'Toto nepostavili ľudia' })).toBeVisible();
  await expect(page.locator('dialog')).toContainText('verí 11 z 11');
  await button(page, /Priviesť ich domov/).click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/domov.png' });
  await expect(page.getByRole('heading', { name: 'Všetci sú doma' })).toBeVisible();
  await expect(page.locator('dialog')).toContainText('11 z 11');
  await button(page, /Založiť novú/).click();
  await expect(page.getByRole('heading', { name: 'Jedenásť ľudí a žiadna stopa' })).toBeVisible();
  await page.screenshot({ path: 'test-results/uvod.png' });
  await button(page, /Začať pátrať/).click();
  await expect(page.getByText('Počúvaj okolie')).toBeVisible();
});

test('druhá vlna: tábor, tavič a zhodené zásoby', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.layer = 1;
    s.drilled = 0.42;
    s.trust = 4;
    s.diary.push('glove', 'steps', 'lamp', 'camp', 'antenna', 'pod', 'knock');
    s.perks.plan = true;
    Object.assign(s.sites, {
      camp: 'found',
      antenna: 'found',
      pod: 'found',
      dropWest: 'found',
      dropEast: 'found',
    });
    s.buildings.push(
      {
        id: 98,
        type: 'drill',
        x: SITES.anomaly.x - 6,
        z: SITES.anomaly.z - 1,
        built: 1,
        wear: 0,
        on: true,
      },
      {
        id: 99,
        type: 'melter',
        x: SITES.anomaly.x - 2,
        z: SITES.anomaly.z - 6,
        built: 1,
        wear: 0,
        on: true,
      },
    );
  });
  await expect(page.getByText('Je tam niekto?')).toBeVisible();
  await expect(page.getByText(/Tavíme kov/)).toBeVisible();
  await expect(page.getByText(/Ďalší nález o/)).toBeVisible();
  await expect(page.getByText('Z výpravy nám verí 4 z 11')).toBeVisible();
  // Oddialenie, aby bolo vidno celé okolie.
  await page.mouse.move(640, 350);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/wave2.png' });
  await button(page, /Zhodený materiál/).click();
  await expect(button(page, /Zhodený materiál/)).toBeHidden();
});

test('pred zimou hra povie, čo ešte chýba', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.shift = 230 - s.time;
    s.fuel = 20;
  });
  await expect(page.getByText(/Ešte treba:/)).toBeVisible();
  await page.screenshot({ path: 'test-results/zima-varovanie.png' });
});

test('oprava, objednávka paliva a vypnutie budovy', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.buildings.find((b) => b.type === 'pad')!.wear = 1;
    s.buildings.find((b) => b.type === 'lab')!.wear = 0.7;
  });
  await page.screenshot({ path: 'test-results/worn.png' });
  await button(page, /Opraviť: Heliport/).click();
  await expect(button(page, /Opraviť: Heliport/)).toBeHidden();
  await expect(page.locator('.stat').first()).toContainText('112');
  const fuel = button(page, /^Palivo$/);
  await fuel.click();
  await expect(fuel).toHaveAttribute('aria-pressed', 'true');
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 2 - 60);
  await expect(page.getByRole('heading', { name: 'Veliteľstvo' })).toBeVisible();
  await expect(button(page, /Vypnúť/)).toHaveCount(0);
});

test('zima a chladnúca stanica', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.time = 340;
    s.stormAt = 900;
    s.fuel = 0;
    s.warmth = 45;
  });
  await expect(page.getByText('Došlo palivo')).toBeVisible();
  await page.waitForTimeout(4500);
  await page.screenshot({ path: 'test-results/winter.png' });
  await button(page, /Trojnásobná/).click();
  await expect(page.getByRole('heading', { name: 'Stanicu sme opustili' })).toBeVisible({
    timeout: 25_000,
  });
});

test('hra prežije obnovenie stránky', async ({ page }) => {
  await resume(page, (s) => (s.material = 777));
  await page.reload();
  await expect(page.locator('.stat').first()).toContainText('777');
});

for (const [name, width, height] of [
  ['mobil', 375, 720],
  ['tablet', 820, 1100],
  ['monitor', 1680, 1000],
] as const) {
  test(`rozloženie: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await resume(page, grown);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/${name}.png` });
    await expect(button(page, /Vysielač/)).toBeInViewport();
    await expect(button(page, /Pauza/)).toBeInViewport({ ratio: 1 });
  });
}

test('búrka', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.time = 100;
    s.stormAt = 100;
  });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'test-results/storm.png' });
});
