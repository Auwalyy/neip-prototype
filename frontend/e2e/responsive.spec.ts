import { expect, test } from '@playwright/test';

const PAGES = ['/', '/insights', '/states', '/states/24', '/projects', '/projects/NEIP-DEMO-001', '/analytics', '/about', '/login'];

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

test('admin pages have no horizontal overflow on mobile', async ({ page }) => {
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!password, 'Set E2E_ADMIN_PASSWORD to include admin pages');
  await page.goto('/login');
  await page.getByLabel('Email address').fill(process.env.E2E_ADMIN_EMAIL ?? 'admin@neip.local');
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: /Sign in/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  for (const path of ['/admin', '/admin/datasets', '/admin/datasets/upload', '/admin/import-logs']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
});
