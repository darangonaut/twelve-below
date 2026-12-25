import { expect, test } from '@playwright/test';
import { advanceUntil, button, land, tab } from './helpers';

test('pauza zastaví čas, rýchlosť ho rozbehne', async ({ page }) => {
  await land(page, 5);
  const clock = page.locator('.date span');
  const start = await clock.textContent();
  await page.waitForTimeout(1500);
  expect(await clock.textContent()).toBe(start);
  await button(page, '4×').click();
  await expect(clock).not.toHaveText(start!);
  await button(page, 'Pauza').click();
  const paused = await clock.textContent();
  await page.waitForTimeout(1200);
  expect(await clock.textContent()).toBe(paused);
});

test('kritická udalosť sa nedá odkliknúť a prežije obnovenie stránky', async ({ page }) => {
  await land(page, 1);
  await advanceUntil(page, /Základňa stojí/);
  await tab(page, 'Náklad');
  await button(page, 'Naplniť sane rovnomerne').click();
  await button(page, 'Preložiť náklad').click();
  await tab(page, 'Plán');
  await button(page, 'Južný pól').click();
  await button(page, 'Ísť sem').click();
  const dialog = page.getByRole('dialog');
  for (let i = 0; i < 40 && !(await dialog.isVisible()); i++) {
    await button(page, 'Do udalosti').click();
    await expect(page.locator('.clock .on')).toHaveText('Pauza', { timeout: 20_000 });
  }
  const title = await dialog.getByRole('heading').textContent();
  await page.screenshot({ path: 'test-results/event.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  const date = await page.locator('.date').textContent();
  await page.reload();
  await expect(dialog.getByRole('heading')).toHaveText(title!);
  expect(await page.locator('.date').textContent()).toBe(date);
  await dialog.locator('.options button:enabled').first().click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.clock .on')).toHaveText('Pauza');
});

test('uloženie do pozície a načítanie vráti rovnaký dátum', async ({ page }) => {
  await land(page, 9);
  await button(page, 'Do rána').click();
  await expect(page.locator('.date strong')).toHaveText('2. septembra 1911');
  await button(page, 'Uloženia').click();
  await button(page, 'Uložiť do: Pozícia 1').click();
  await expect(page.getByRole('dialog')).toContainText('2. septembra 1911');
  await button(page, 'Zavrieť').click();
  await button(page, 'Do rána').click();
  await expect(page.locator('.date strong')).toHaveText('3. septembra 1911');
  await button(page, 'Uloženia').click();
  page.once('dialog', (d) => void d.accept());
  await button(page, 'Načítať: Pozícia 1').click();
  await expect(page.locator('.date strong')).toHaveText('2. septembra 1911');
});

for (const [name, width, height] of [
  ['mobil', 375, 760],
  ['tablet', 820, 1100],
  ['notebook', 1280, 720],
  ['monitor', 1680, 1000],
] as const) {
  test(`rozloženie bez vodorovného posúvania: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: name === 'mobil' ? 'dark' : 'light' });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '90° South' })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/setup-${name}.png` });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await land(page, 1);
    await advanceUntil(page, /Základňa stojí/);
    await page.screenshot({ path: `test-results/game-${name}.png`, fullPage: true });
    expect(await overflow()).toBeLessThanOrEqual(0);
    for (const id of ['Náklad', 'Posádka']) {
      await tab(page, id);
      await page.screenshot({ path: `test-results/${id}-${name}.png`, fullPage: true });
      expect(await overflow()).toBeLessThanOrEqual(0);
    }
  });
}
