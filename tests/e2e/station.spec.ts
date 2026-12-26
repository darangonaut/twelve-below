import { expect, test, type Page } from '@playwright/test';
import { NOTES } from '../../src/ui/texts';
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
  await button(page, /Pokračovať/).click();
  await expect(page.locator('.build img')).toHaveCount(9);
}

/** Rozrastená stanica na posúdenie vzhľadu. */
const grown = (s: Station) => {
  s.material = 120;
  s.time = 5;
  Object.assign(s.sites, { cache: 'done', wreck: 'done', shard: 'done', anomaly: 'found' });
  s.diary = ['cache', 'wreck', 'shard', 'anomaly'];
  const add = (type: Station['buildings'][number]['type'], x: number, z: number) =>
    s.buildings.push({ id: s.nextId++, type, x, z, built: 1, wear: 0, on: true, upgrades: [] });
  add('mast', 16, 26);
  add('lab', 20, 15);
  add('habitat', 21, 28);
  add('habitat', 25, 28);
  add('garage', 27, 25);
  add('generator', 24, 16);
  add('turbine', 14, 19);
  add('workshop', 17, 17);
};

test('úvodná obrazovka vysvetlí hru, spustí ju a dá sa k nej vrátiť', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Twelve Below' })).toBeVisible();
  await expect(button(page, /Pokračovať/)).toHaveCount(0);
  await expect(page.locator('.how img')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/uvod.png' });
  await page.setViewportSize({ width: 375, height: 720 });
  await page.screenshot({ path: 'test-results/uvod-mobil.png' });
  await expect(button(page, /Nová hra/)).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await button(page, /Nová hra/).click();
  await expect(page.getByRole('heading', { name: 'Postav vysielač' })).toBeVisible();
  await button(page, /Úvod a pomoc/).click();
  await button(page, /Pokračovať/).click();
  await expect(page.getByRole('heading', { name: 'Postav vysielač' })).toBeVisible();
});

test('obrázky v denníku', async ({ page }) => {
  const ids = Object.keys(NOTES) as (keyof typeof NOTES)[];
  await resume(page, (s) => (s.diary = ids));
  await button(page, /^Denník/).click();
  const shots = [];
  for (let i = ids.length; i > 0; i--) {
    await expect(page.locator('.leaf img')).toBeVisible();
    shots.push(await page.locator('.leaf img').getAttribute('src'));
    if (i > 1) await button(page, /Predošlá/).click();
  }
  expect(new Set(shots).size).toBe(ids.length);
  expect(errors).toEqual([]);
  // Všetky naraz na jednom hárku, aby sa dali pozrieť.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.setContent(
    `<body style="margin:0;display:grid;grid-template-columns:repeat(6,1fr);background:#8fb6e6">${shots.map((src) => `<img width="100%" src="${src}">`).join('')}</body>`,
  );
  await page.screenshot({ path: 'test-results/obrazky.png' });
  // Hárok nie je stránka hry, jeho chýbajúca ikona nevadí.
  errors.length = 0;
});

test('zradcu odhalia dve stopy', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.traitor = 'nina';
    s.planted = false;
    s.traces = 1;
    s.cards = ['search', 'accuse'];
  });
  await button(page, /Hľadať stopy/).click();
  await expect(page.getByRole('heading', { name: 'Druhá stopa' })).toBeVisible();
  await button(page, /Zapísať/).click();
  await expect(page.locator('dialog')).toContainText(/nočnej služby.*fajčí/);
  await page.screenshot({ path: 'test-results/zradca.png' });
  await button(page, /^Nina/).click();
  await expect(page.locator('dialog')).toContainText('povie Nina');
  await button(page, /Odpustiť/).click();
  await button(page, /^Denník/).click();
  await expect(page.getByRole('heading', { name: 'Priznanie' })).toBeVisible();
  await expect(page.locator('dialog')).toContainText('Rozhodli sme sa: Odpustiť');
  await page.screenshot({ path: 'test-results/dennik.png' });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('heading', { name: 'Druhá stopa' })).toBeVisible();
  await button(page, /Ďalšia/).click();
  await button(page, /Ďalšia/).click();
  await expect(page.getByRole('heading', { name: 'Prázdna strana' })).toBeVisible();
  await expect(button(page, /Ďalšia/)).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
});

test('postaví vysielač a pošle vozidlo za signálom', async ({ page }) => {
  await resume(page, (s) => (s.scan = 0.97));
  await expect(page.locator('.build [aria-current]')).toContainText('Vysielač');
  await page.screenshot({ path: 'test-results/start.png' });
  await button(page, /Vysielač/).click();
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2 + 60, height / 2 + 130, { steps: 3 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/ghost.png' });
  // Klik na okraj veliteľstva: vysielač sa sám prichytí vedľa.
  await page.mouse.click(width / 2 + 60, height / 2);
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
    // Miesto pre celú výpravu.
    s.gone = -20;
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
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
  await expect(page.locator('dialog')).toContainText('Verí nám 11 z 11');
  await button(page, /Priviesť ich domov/).click();
  await expect(page.getByRole('heading', { name: 'Kto podrží dvere?' })).toBeVisible();
  await expect(button(page, /Dvere podrží Adam/)).toBeDisabled();
  await button(page, /Zakliniť ich/).click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/domov.png' });
  await expect(page.getByRole('heading', { name: 'Všetci sú doma' })).toBeVisible();
  await expect(page.locator('dialog')).toContainText('11 z 11');
  await button(page, /Založiť novú/).click();
  await expect(page.getByRole('heading', { name: 'Postav vysielač' })).toBeVisible();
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
        upgrades: [],
      },
      {
        id: 99,
        type: 'melter',
        x: SITES.anomaly.x - 2,
        z: SITES.anomaly.z - 6,
        built: 1,
        wear: 0,
        on: true,
        upgrades: [],
      },
    );
  });
  await expect(page.getByText('Je tam niekto?')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tavíme, chýba ľudí: 2' })).toBeVisible();
  await expect(page.getByText(/ďalší nález o/i)).toBeVisible();
  await expect(page.getByText(/Teraz zachránime/)).toBeVisible();
  // Ani s dlhou úlohou nesmie ľavý panel zaliezť pod stavebnú lištu.
  await page.screenshot({ path: 'test-results/panel.png' });
  const diary = await page.locator('button.diary').boundingBox();
  const bar = await page.locator('footer .build').boundingBox();
  expect(diary!.y + diary!.height).toBeLessThanOrEqual(bar!.y);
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
  await expect(button(page, /Opraviť všetko/)).toBeVisible();
  await button(page, /Opraviť: Heliport/).click();
  await expect(button(page, /Opraviť: Heliport/)).toBeHidden();
  await expect(page.locator('.stat').first()).toContainText('112');
  const fuel = button(page, /^Palivo \d/);
  await fuel.click();
  await expect(fuel).toHaveAttribute('aria-pressed', 'true');
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 2 - 60);
  await expect(page.getByRole('heading', { name: 'Veliteľstvo' })).toBeVisible();
  await expect(button(page, /Vypnúť/)).toHaveCount(0);
});

test('zostup pod ľad od výberu dvojice po návrat', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.traitor = 'nina';
    s.diary.push('crew');
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  await button(page, /Zostúpiť pod ľad/).click();
  await button(page, /^Eva/).click();
  await expect(page.locator('.setup .go .main')).toBeDisabled();
  await button(page, /^Nina/).click();
  await button(page, /Teplý prameň/).click();
  await page.screenshot({ path: 'test-results/zostup-vyber.png' });
  await page.locator('.setup .go .main').click();
  await expect(page.getByRole('heading', { name: 'Teplo 10' })).toBeVisible();
  await expect(page.locator('.marker.room')).toHaveCount(3);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/zostup.png' });
  await page.locator('.marker.room').first().click();
  await expect(button(page, /Výťah hore/)).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'test-results/zostup2.png' });
  // Na telefóne musí byť vidno každú miestnosť, kam sa dá ísť, inak sa hra zasekne.
  await page.setViewportSize({ width: 375, height: 720 });
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(1100);
    await page.screenshot({ path: 'test-results/zostup-mobil.png' });
    const rooms = page.locator('.marker.room');
    for (const room of await rooms.all()) await room.click({ trial: true });
    if (i < 2)
      await page
        .locator('.marker.room:not(.known)')
        .filter({ hasNotText: 'Výťah' })
        .first()
        .click();
  }
  const panel = await page.locator('aside.trek').boundingBox();
  expect(panel!.height).toBeLessThan(200);
  await page.setViewportSize({ width: 1280, height: 720 });
  await button(page, /Ukončiť zostup/).click();
  await expect(page.getByRole('heading', { name: 'Sú späť' })).toBeVisible();
  await button(page, /Späť na stanicu/).click();
  // Výťah sa po návrate chvíľu rozmŕza.
  await expect(button(page, /Zostúpiť pod ľad/)).toBeDisabled();
  await expect(button(page, /Zostúpiť pod ľad/)).toContainText('výťah až o');
});

test('najdlhšia jaskyňa sa zmestí vedľa panelov a dá sa klikať aj na miestnosť', async ({
  page,
}) => {
  await resume(page, (s) => {
    grown(s);
    s.treks = 6;
    s.stormAt = s.time - 1;
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  await button(page, /Zostúpiť pod ľad/).click();
  await button(page, /^Karol/).click();
  await button(page, /^Oskar/).click();
  await page.locator('.setup .go .main').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/zostup-velky.png' });
  const label = await page.locator('.marker.room').first().boundingBox();
  await page.mouse.click(label!.x + label!.width / 2, label!.y + label!.height + 25);
  await expect(button(page, /Výťah hore/)).toBeVisible();
  await expect
    .poll(async () => (await button(page, /Výťah hore/).boundingBox())!.x)
    .toBeGreaterThan(300);
  // Jedno kliknutie na výťah zostup neukončí.
  await button(page, /Výťah hore/).click();
  await expect(page.getByRole('heading', { name: 'Sú späť' })).toBeHidden();
  await button(page, /Naozaj skončiť/).click();
  await expect(page.getByRole('heading', { name: 'Sú späť' })).toBeVisible();
});

test('spiaca dvojica sa dá zachrániť zostupom', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.diary.push('knock');
    s.trust = 6;
    s.strays = 1;
    s.cards = ['stray'];
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  await page.screenshot({ path: 'test-results/dvojica-karta.png' });
  await button(page, /Zostúpiť po nich/).click();
  // Výber dvojice sa otvorí sám; zavrieť ho a vrátiť sa k nemu musí ísť tiež.
  await button(page, /^Zrušiť/).click();
  await expect(page.getByRole('heading', { name: /Dvojica čaká v ľade/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/dvojica-mapa.png' });
  await button(page, /Zostúpiť pod ľad/).click();
  await button(page, /^Eva/).click();
  await button(page, /^Karol/).click();
  await page.locator('.setup .go .main').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/dvojica-zostup.png' });
});

test('budova sa vylepší jedným z dvoch spôsobov', async ({ page }) => {
  await resume(page, grown);
  await expect(page.getByText(/Vždy si vyberieš jedno z dvoch/)).toBeVisible();
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 2 - 60);
  await expect(page.getByRole('group', { name: /Vylepšenie/ }).getByRole('button')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/vylepsenie.png' });
  const side = await page.locator('button.diary').boundingBox();
  const panel = await page.locator('footer .detail').boundingBox();
  expect(side!.x + side!.width).toBeLessThanOrEqual(panel!.x);
  await button(page, /Lôžka navyše/).click();
  await expect(page.getByRole('group', { name: /Vylepšenie/ })).toHaveCount(0);
  await expect(page.locator('.stat').nth(3)).toContainText('/14');
  await button(page, /Zavrieť/).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/vylepsene.png' });
});

test('zima a chladnúca stanica', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.time = 340;
    s.stormAt = 900;
    s.fuel = 0;
    s.warmth = 45;
  });
  await expect(page.locator('dialog')).toContainText('Stanica mrzne');
  await expect(button(page, /Kúriť naftou/)).toBeDisabled();
  await page.screenshot({ path: 'test-results/mrzneme.png' });
  await button(page, /Vyriešim to inak/).click();

  await expect(page.getByText('Došlo palivo')).toBeVisible();
  await page.waitForTimeout(4500);
  await page.screenshot({ path: 'test-results/winter.png' });
  await button(page, /Trojnásobná/).click();
  await expect(page.getByRole('heading', { name: 'Stanicu sme opustili' })).toBeVisible({
    timeout: 25_000,
  });
});

test('hra prežije obnovenie stránky', async ({ page }) => {
  await resume(page, (s) => (s.material = 137));
  await page.reload();
  await button(page, /Pokračovať/).click();
  await expect(page.locator('.stat').first()).toContainText('137');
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
    // Lišta sa posunie na budovu, ktorú žiada úloha.
    await expect(page.locator('.build [aria-current]')).toBeInViewport();
    if (width < 760) {
      // Rozbalený vrtuľník a úloha, potom pokazené budovy.
      await button(page, /^Vrtuľník/).click();
      await button(page, /^Palivo/).click();
      await button(page, /Podrobnosti/).click();
      await page.screenshot({ path: 'test-results/mobil-uloha.png' });
      await button(page, /Zbaliť/).click();
    }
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

test('pred koncom hra povie, o koľkých sa nemá kto postarať, a dá čas na prípravu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await resume(page, (s) => {
    grown(s);
    Object.assign(s, { layer: 2, drilled: 1, trust: 9, cards: ['final'] });
    s.diary.push('knock');
  });
  await expect(page.getByText(/voľných ľudí chýba \d+/)).toBeVisible();
  await page.screenshot({ path: 'test-results/dvere.png' });
  await button(page, /Ešte sa pripraviť/).click();
  await expect(page.getByRole('heading', { name: /Dvere sa zavrú o/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/dvere-cakanie.png' });
  await button(page, /Sme pripravení/).click();
  await expect(page.getByRole('heading', { name: 'Toto nepostavili ľudia' })).toBeVisible();
  await expect(button(page, /Ešte sa pripraviť/)).toBeDisabled();
});

test('kým sa vyberá dvojica na zostup, čas stojí', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await resume(page, (s) => {
    grown(s);
    s.buildings.push({
      id: s.nextId++,
      type: 'drill',
      x: 27,
      z: 27,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  await button(page, /^Zostúpiť pod ľad/).click();
  await page.waitForTimeout(300);
  const clock = page.locator('.forecast b').first();
  const before = await clock.textContent();
  await page.waitForTimeout(2500);
  expect(await clock.textContent()).toBe(before);
  await expect(button(page, /^Zostúpiť/).last()).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.setup .way')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/vyber-mobil.png' });
});

test('drobná ponuka čaká pri okraji a otvorí sa až po kliknutí', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await resume(page, (s) => {
    grown(s);
    s.offer = { id: 'trader', until: s.time + 40 };
    s.buildings.slice(-2).forEach((b) => (b.wear = 0.8));
  });
  await page.waitForTimeout(500);
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/ponuka.png' });
  await button(page, /Loď pri pobreží/).click();
  await expect(page.locator('dialog')).toContainText('kapitán');
});

test('v poslednej kapitole sa dá na vrt poslať druhá zmena', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    Object.assign(s, { layer: 2, drilled: 0.72, trust: 11, time: 1210, material: 150 });
    s.diary.push('glove', 'steps', 'lamp', 'knock', 'slow');
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  await page.screenshot({ path: 'test-results/zmena.png' });
  const diary = await page.locator('button.diary').boundingBox();
  const bar = await page.locator('footer .build').boundingBox();
  expect(diary!.y + diary!.height).toBeLessThanOrEqual(bar!.y);
  await button(page, /Druhá zmena/).click();
  await expect(button(page, /Druhá zmena/)).toBeHidden();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.screenshot({ path: 'test-results/zmena-mobil.png' });
  for (const name of [/Zostúpiť pod ľad/, /Denník/]) {
    const cut = await button(page, name).evaluate((b) => b.scrollWidth > b.clientWidth);
    expect(cut).toBe(false);
  }
  await expect(page.locator('.diary small')).toBeVisible();
});

test('novinky neprezradia príbeh, kým si to hráč nevyžiada', async ({ page }) => {
  await page.goto('/');
  await button(page, /Novinky/).click();
  await expect(page.locator('dialog')).not.toContainText(/zradc|nastraž/i);
  await expect(page.locator('dialog')).not.toContainText('(príbeh)');
  await button(page, /prezrádzajú príbeh/).click();
  await expect(page.locator('dialog')).toContainText(/zradc/i);
  await expect(page.locator('dialog')).not.toContainText('(príbeh)');
});

test('štyri akcie naraz sa na telefóne dajú prečítať', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await resume(page, (s) => {
    grown(s);
    Object.assign(s, { layer: 2, drilled: 0.72, trust: 11, time: 1210, material: 150 });
    s.choices.cold = 1;
    s.diary.push('glove', 'steps', 'lamp', 'knock', 'slow');
    s.offer = { id: 'pilot', until: s.time + 40 };
    for (const b of s.buildings) if (b.type === 'habitat') b.wear = 1;
    s.buildings.push({
      id: 99,
      type: 'drill',
      x: SITES.anomaly.x - 6,
      z: SITES.anomaly.z - 1,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  const all = page.locator('.quick button');
  await expect(all).toHaveCount(4);
  for (const one of await all.all()) {
    const { width, height } = (await one.boundingBox())!;
    expect(width).toBeGreaterThan(height * 1.8);
  }
  await page.screenshot({ path: 'test-results/akcie-mobil.png' });
});

test('keď v zostupe dochádza teplo, texty ostanú viditeľné', async ({ page }) => {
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
      upgrades: [],
    });
  });
  await button(page, /Zostúpiť pod ľad/).click();
  await button(page, /^Eva/).click();
  await button(page, /^Oskar/).click();
  await page.locator('.setup .go .main').click();
  // Každý krok míňa teplo, kým panel nesčervenie.
  for (let i = 0; i < 8 && !(await page.locator('aside.trek .urgent').isVisible()); i++)
    await page.locator('.marker.room').last().click();
  await expect(page.locator('aside.trek .urgent')).toBeVisible();
  await expect(page.getByText(/Eva a Oskar nesú/)).toBeVisible();
});

test('jazyk sa vyberá na úvode, vydrží a rozohraná hra ostane', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.material = 77;
  });
  await button(page, /Úvod a pomoc/).click();
  await button(page, /English/).click();
  await expect(page.getByText('In March 1958, eleven people vanished here.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.screenshot({ path: 'test-results/uvod-en.png' });
  await button(page, /What's new/).click();
  await expect(page.getByRole('heading', { name: /The game in English/ })).toBeVisible();
  await button(page, /Close/).click();
  await button(page, /Continue/).click();
  await expect(page.locator('.stat', { hasText: 'Material' })).toContainText('77');
  await expect(page.locator('.build')).toContainText('Radio mast');
  await expect(page.locator('.game')).not.toContainText(/[áäčďéíľňóôšťúýž]/i);
  await page.screenshot({ path: 'test-results/stanica-en.png' });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.screenshot({ path: 'test-results/mobil-en.png' });
  await page.goto('/');
  await button(page, /Čeština/).click();
  await expect(page.getByText('V březnu 1958 tu zmizelo jedenáct lidí.')).toBeVisible();
  await page.screenshot({ path: 'test-results/uvod-cs-mobil.png' });
});

test.describe('nový hráč z cudziny', () => {
  test.use({ locale: 'de-DE' });
  test('začne po anglicky a bez hry nemá čo pokračovať', async ({ page }) => {
    await page.goto('/');
    await expect(button(page, /New game/)).toBeVisible();
    await button(page, /Slovenčina/).click();
    await expect(button(page, /Nová hra/)).toBeVisible();
    await expect(button(page, /Pokračovať/)).toHaveCount(0);
  });
});

test('nová hra sa najprv opýta, či zmazať rozohranú', async ({ page }) => {
  await resume(page, (s) => (s.material = 137));
  await button(page, /Úvod a pomoc/).click();
  const material = () =>
    page.evaluate(() => Math.floor(JSON.parse(localStorage.getItem('90-south.stanica')!).material));
  await button(page, /Nová hra/).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/nova-hra.png' });
  await button(page, /Nechať rozohranú/).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await material()).toBe(137);
  await button(page, /Nová hra/).click();
  await button(page, /Zmazať a začať novú/).click();
  await expect(page.getByRole('heading', { name: 'Postav vysielač' })).toBeVisible();
  expect(await material()).not.toBe(137);
});

test('karta budovy z úlohy svieti a na telefóne sa sama ukáže', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await resume(page, (s) => {
    grown(s);
    // Úloha žiada vrtnú vežu a tá je v lište predposledná.
    s.fuel = 200;
  });
  const wanted = page.locator('.build [aria-current]');
  await expect(wanted).toHaveCount(1);
  await expect(wanted).toContainText('Vrtná veža');
  await expect(wanted).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/karta-z-ulohy.png' });
  await wanted.click();
  await expect(wanted).toHaveCount(0);
});

test('bez 3D grafiky hra povie, čo s tým', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText('Prehliadač nevie zobraziť 3D grafiku.')).toBeVisible();
  await expect(button(page, /Skúsiť znova/)).toBeVisible();
  await page.screenshot({ path: 'test-results/bez-grafiky.png' });
});

test('pri trojnásobnej rýchlosti ponuka počká a jej koniec hra oznámi', async ({ page }) => {
  await resume(page, (s) => {
    grown(s);
    s.fuel = 170;
    s.offer = { id: 'trader', until: s.time + 6 };
  });
  await button(page, /Trojnásobná/).click();
  await page.waitForTimeout(3500);
  await expect(page.locator('.offer')).toBeVisible();
  await expect(page.getByText('Ponuka vypršala, nič sa nestalo.')).toBeVisible();
  await expect(page.locator('.offer')).toHaveCount(0);
});

test('prehra povie, koľkých sme stihli zachrániť', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await resume(page, (s) => {
    grown(s);
    s.diary.push('knock');
    s.asleep = 2;
    s.drilled = 0.6;
    s.fuel = 0;
    s.warmth = 0.01;
    s.buildings = s.buildings.filter((b) => b.type !== 'turbine');
  });
  await expect(page.getByRole('heading', { name: 'Stanicu sme opustili' })).toBeVisible();
  await expect(page.locator('dialog')).toContainText('2 z 11');
  await page.screenshot({ path: 'test-results/prehra.png' });
});
