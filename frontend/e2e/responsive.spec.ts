import { expect, test } from '@playwright/test';

const PAGES = ['/', '/states', '/states/24', '/projects', '/projects/NEIP-DEMO-001', '/analytics', '/about', '/login'];

for (const path of PAGES) {
  test(`no horizontal overflow on mobile: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('load');
    await page.waitForTimeout(2500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('mobile navigation menu works', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Energy Projects' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Energy Project Explorer' })).toBeVisible();
});

test('map is usable on mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(37);
  await page.getByLabel('Select a state').selectOption({ label: 'Kano' });
  await expect(page.getByRole('complementary', { name: 'State details' }).getByRole('heading', { name: 'Kano' })).toBeVisible();
});
