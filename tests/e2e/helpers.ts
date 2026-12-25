import { expect, type Page } from '@playwright/test';

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
export const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

/** Vylodí sa s predvolenou výbavou na danej mape. */
export async function land(page: Page, seed: number) {
  await page.goto('/');
  await page.getByLabel(/Číslo mapy/).fill(String(seed));
  await button(page, 'Vylodiť sa').click();
  await expect(page.getByText('Výprava pristála na pobreží')).toBeVisible();
}

/** Posúva čas do významných udalostí, kým sa v denníku neobjaví text. Dialógy rieši prvou možnosťou. */
export async function advanceUntil(page: Page, text: RegExp): Promise<'found' | 'ended'> {
  const newest = page.locator('.log li');
  const before = await newest.filter({ hasText: text }).count();
  const skip = button(page, 'Do udalosti');
  for (let i = 0; i < 80; i++) {
    if (await button(page, 'Pripraviť novú výpravu').isVisible()) return 'ended';
    const option = page.locator('dialog .options button:enabled').first();
    if (await option.isVisible()) {
      await option.click();
      continue;
    }
    if ((await newest.filter({ hasText: text }).count()) > before) return 'found';
    await skip.click();
    await expect(page.locator('.clock .on')).toHaveText('Pauza', { timeout: 20_000 });
  }
  throw new Error(`Nenastalo: ${text}`);
}
