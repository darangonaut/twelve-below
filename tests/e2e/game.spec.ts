import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/game/game';
import { neighbours } from '../../src/game/map';
import { FINDS, type State } from '../../src/game/rules';

const button = (page: Page, name: RegExp) => page.getByRole('button', { name });

async function start(page: Page, seed: number, hero = 'Runa') {
  await page.goto(`/?mapa=${seed}`);
  await page.getByText(new RegExp(`^${hero},`)).click();
  await button(page, /Vyraziť/).click();
  await expect(page.getByText('Vitaj!')).toBeVisible();
}

test('hra sa dá dohrať klikaním až po hviezdičky', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 5);
  const dialog = page.getByRole('dialog');
  let shot = 0;
  let last = -1;
  for (let i = 0; i < 160; i++) {
    if (await button(page, /Nová mapa/).isVisible()) break;
    if (await dialog.isVisible()) {
      if (shot < 6) await page.screenshot({ path: `test-results/card-${shot++}.png` });
      await dialog.getByRole('button').first().click();
      continue;
    }
    // Vždy na východ, kým sa dá; inak tábor.
    const targets = await page
      .locator('.target:not(.off)')
      .evaluateAll((nodes) => nodes.map((n) => Number((n as SVGElement).dataset.tile)));
    const go = targets.filter((t) => t !== last).sort((a, b) => (b % 11) - (a % 11))[0];
    if (i === 6) await page.screenshot({ path: 'test-results/play.png' });
    if (go === undefined) await button(page, /Utáboriť sa/).click();
    else {
      last = Number(go);
      await page.locator(`[data-tile="${go}"]`).focus();
      await page.keyboard.press('Enter');
    }
  }
  await page.screenshot({ path: 'test-results/result.png' });
  await expect(dialog).toContainText('Dosiahnuť južný pól');
  expect(errors).toEqual([]);
  await button(page, /Skúsiť tú istú mapu/).click();
  await expect(page.getByText('Deň 1 z')).toBeVisible();
});

test('rozohraná výprava prežije obnovenie stránky', async ({ page }) => {
  await start(page, 8);
  await page.locator('.target').first().click();
  await expect(page.getByText('Deň 2 z')).toBeVisible();
  await page.reload();
  await button(page, /Pokračovať/).click();
  await expect(page.getByText('Deň 2 z')).toBeVisible();
});

test('sklad ubere jedlo a dá sa z neho zobrať', async ({ page }) => {
  await start(page, 8, 'Olav');
  await page.locator('.target').first().click();
  const food = page.getByRole('img', { name: /^Jedlo/ });
  await expect(food).toHaveAccessibleName('Jedlo: 19 z 20');
  await button(page, /Nechať sklad/).click();
  await expect(food).toHaveAccessibleName('Jedlo: 16 z 20');
  await button(page, /Zobrať zo skladu/).click();
  await expect(food).toHaveAccessibleName('Jedlo: 19 z 20');
});

for (const [name, width, height] of [
  ['mobil', 375, 720],
  ['tablet', 820, 1100],
  ['notebook', 1280, 720],
  ['monitor', 1680, 1000],
] as const) {
  test(`rozloženie: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `test-results/start-${name}.png` });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await expect(button(page, /Vyraziť/)).toBeInViewport({ ratio: 1 });
    await start(page, 5);
    await page.locator('.target').first().click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `test-results/game-${name}.png` });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await expect(button(page, /Utáboriť sa/)).toBeInViewport();
  });
}

/** Otvorí hru v pripravenom stave cez uloženú hru. */
async function resume(page: Page, change: (state: State) => void) {
  const state = newGame(5, 'tonka');
  change(state);
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('90-south.hra', s), JSON.stringify(state));
  await page.reload();
  await button(page, /Pokračovať/).click();
}

test('návrat z pólu domov je výhra s tromi hviezdičkami', async ({ page }) => {
  await resume(page, (s) => {
    s.at = neighbours(s.base).find((t) => s.tiles[t]!.kind === 'snow')!;
    s.poleReached = true;
    s.day = 44;
    s.found = ['whale', 'cave', 'fossil', 'crate'];
  });
  await page.screenshot({ path: 'test-results/dusk.png' });
  await page.getByRole('button', { name: /základňa/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Sme doma!' })).toBeVisible();
  await expect(page.locator('.stars .won')).toHaveCount(3);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/won.png' });
});

test('karty objavov a pólu', async ({ page }) => {
  for (const card of [
    { type: 'pole' as const },
    ...FINDS.map((id) => ({ type: 'find' as const, id })),
  ]) {
    await resume(page, (s) => {
      s.card = card;
    });
    await expect(page.getByText('Vieš, že…')).toBeVisible();
    await page.waitForTimeout(300);
    await page
      .getByRole('dialog')
      .screenshot({ path: `test-results/find-${card.type === 'find' ? card.id : 'pole'}.png` });
    await button(page, /Ideme ďalej/).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }
});
