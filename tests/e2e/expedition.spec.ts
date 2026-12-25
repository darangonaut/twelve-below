import { expect, test } from '@playwright/test';
import { advanceUntil, button, land, tab } from './helpers';

test('celá výprava na pól a späť len cez rozhranie', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await land(page, 1);
  await advanceUntil(page, /Základňa stojí/);

  const fill = async () => {
    await tab(page, 'Náklad');
    await button(page, 'Naplniť sane rovnomerne').click();
    const move = button(page, 'Preložiť náklad');
    if (await move.isEnabled()) await move.click();
  };
  const goTo = async (place: string, done: RegExp) => {
    await tab(page, 'Plán');
    await button(page, place).click();
    await button(page, 'Ísť sem').click();
    return advanceUntil(page, done);
  };

  await fill();
  // Sklad 12 políčok na juh: výber na mape klávesnicou.
  const map = page.getByRole('application');
  await map.focus();
  for (let i = 0; i < 12; i++) await map.press('ArrowUp');
  await map.press('Enter');
  await advanceUntil(page, /došla do cieľa/);
  await tab(page, 'Náklad');
  await button(page, 'Postaviť tu sklad').click();
  await button(page, 'Nechať si len na cestu domov').click();
  await button(page, 'Preložiť náklad').click();
  await goTo('Základňa', /je na základni/);

  await fill();
  await goTo('Sklad S1', /je pri sklade S1/);
  await fill();
  await page.screenshot({ path: 'test-results/depot.png' });
  await goTo('Južný pól', /Južný pól, /);
  await page.screenshot({ path: 'test-results/pole.png' });
  let state = await goTo('Sklad S1', /je pri sklade S1/);
  if (state === 'found') {
    await fill();
    state = await goTo('Základňa', /je na základni/);
  }
  expect(state).toBe('ended');
  await page.screenshot({ path: 'test-results/result.png' });
  await expect(page.getByRole('dialog')).toContainText('Pól dosiahnutý, všetci doma');
  await expect(page.getByRole('dialog')).toContainText('Kronika');
  expect(errors).toEqual([]);
});
