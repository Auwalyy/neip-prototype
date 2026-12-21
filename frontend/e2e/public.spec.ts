import { expect, test } from '@playwright/test';

test.describe('public dashboard', () => {
  test('overview shows database-driven KPIs, the demo notice and provenance', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('note', { name: 'Demonstration data notice' })).toContainText('DEMO DATA — NOT OFFICIAL STATISTICS');
    const api = await (await page.request.get('/api/v1/dashboard/overview')).json();
    const kpi = page.getByRole('region', { name: 'Headline indicators' });
    await expect(kpi).toContainText(`${api.data.kpis.electricityAccessPct.value.toFixed(1)}%`);
    await expect(kpi).toContainText(`${api.data.kpis.statesCovered}`);
    await expect(page.getByRole('heading', { name: 'Data provenance' })).toBeVisible();
  });

  test('main navigation reaches every public section', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [label, heading] of [
      ['State Intelligence', 'State Intelligence'],
      ['Energy Projects', 'Energy Project Explorer'],
      ['Analytics', 'Analytics'],
      ['About & Methodology', 'About & data methodology'],
      ['Overview', 'National energy overview'],
    ]) {
      await nav.getByRole('link', { name: label }).click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
  });

  test('map renders 37 state boundaries, switches metric and shows the selected state', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(37);
    const legend = page.getByRole('figure', { name: /Legend/ });
    await expect(legend).toContainText('Electricity access');
    await page.getByRole('radio', { name: 'Grid supply reliability' }).click();
    await expect(legend).toContainText('Grid supply reliability');

    await page.getByLabel('Select a state').selectOption({ label: 'Lagos' });
    const panel = page.getByRole('complementary', { name: 'State details' });
    await expect(panel.getByRole('heading', { name: 'Lagos' })).toBeVisible();
    for (const label of ['Electricity access', 'Grid supply reliability', 'Clean cooking access', 'Mini-grid sites', 'Solar public facility projects', 'Average tariff', 'Reporting year', 'Provenance']) {
      await expect(panel).toContainText(label);
    }
  });

  test('clicking a state on the map selects it', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(37);
    await page.locator('.leaflet-overlay-pane path').nth(10).click({ force: true });
    await expect(page.getByRole('complementary', { name: 'State details' }).getByText('Selected state')).toBeVisible();
  });

  test('region filter recalculates the overview', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Geopolitical zone').selectOption({ label: 'South West' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('South West energy overview');
    await expect(page.getByRole('region', { name: 'Headline indicators' })).toContainText('6of 6');
  });

  test('state directory filters, sorts and compares states', async ({ page }) => {
    await page.goto('/states');
    await page.getByLabel('Search', { exact: true }).fill('river');
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await page.getByLabel('Search', { exact: true }).fill('');
    await page.getByLabel('Geopolitical zone', { exact: true }).selectOption({ label: 'North East' });
    await expect(page.locator('tbody tr')).toHaveCount(6);
    await page.getByLabel('Compare Borno').check();
    await page.getByLabel('Compare Yobe').check();
    await expect(page.getByRole('heading', { name: 'State comparison' })).toBeVisible();
    await expect(page.locator('table').first()).toContainText('National');
    await expect(page).toHaveURL(/compare=/);
  });

  test('project explorer filters and opens a project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByLabel('Project type').selectOption({ value: 'Solar mini-grid' });
    await expect(page.getByText(/^15 matching records/)).toBeVisible();
    await page.getByLabel('Commissioning year').selectOption('2024');
    const rows = page.locator('tbody tr');
    await expect(rows.first()).toContainText('Solar mini-grid');
    await rows.first().getByRole('link').click();
    await expect(page.getByText('Demo data — not official statistics.').first()).toBeVisible();
    await expect(page.getByText(/PostGIS check/)).toBeVisible();
  });

  test('analytics renders six charts that respond to filters', async ({ page }) => {
    await page.goto('/analytics');
    for (const t of ['Electricity access by state', 'Regional comparison', 'Grid supply reliability by state', 'Clean cooking access by state', 'Population and electricity access', 'Infrastructure indicators']) {
      await expect(page.getByRole('heading', { name: t })).toBeVisible();
    }
    await page.getByLabel('States', { exact: true }).selectOption({ label: 'Kano' });
    await page.getByLabel('States', { exact: true }).selectOption({ label: 'Lagos' });
    await expect(page.getByText('Showing 2 selected states').first()).toBeVisible();
  });
});
