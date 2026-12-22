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
      ['Insights', 'Insights & priorities'],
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

  test('analytics charts switch to a table view and re-sort', async ({ page }) => {
    await page.goto('/analytics');
    const panel = page.locator('section, article, div').filter({ has: page.getByRole('heading', { name: 'Electricity access by state', exact: true }) }).filter({ has: page.getByRole('radiogroup') }).last();
    await panel.getByRole('radio', { name: 'Table' }).click();
    const rows = panel.locator('table:visible tbody tr');
    await expect(rows).toHaveCount(37);
    const firstName = async () => (await rows.first().locator('th, td').first().textContent())?.trim();
    const highest = await firstName();
    await page.getByLabel('Sort states by').selectOption('value-asc');
    await expect.poll(firstName).not.toBe(highest);
    await page.getByLabel('Sort states by').selectOption('name');
    await expect.poll(firstName).toBe('Abia');
    await panel.getByRole('radio', { name: 'Chart' }).click();
    await expect(panel.locator('.recharts-surface').first()).toBeVisible();
  });

  test('insights explain where to act and why, consistent with the API', async ({ page }) => {
    const api = (await (await page.request.get('/api/v1/insights')).json()).data;
    await page.goto('/insights');
    await expect(page.getByRole('heading', { level: 1, name: 'Insights & priorities' })).toBeVisible();
    // Findings: one card per generated finding, each with a recommendation.
    await expect(page.getByRole('article')).toHaveCount(api.findings.length);
    await expect(page.getByRole('article').first()).toContainText('What to do:');
    // Priority ranking: the top state matches the API, and its breakdown is open with actions.
    const top = api.states[0];
    const table = page.locator('#priorities table');
    await expect(table.locator('tbody tr').first()).toContainText(top.stateName);
    await expect(table).toContainText('Score breakdown');
    await expect(table).toContainText(top.actions[0].title);
    // Expanding another state shows its own recommendations.
    const second = api.states[1];
    await page.getByRole('button', { name: `Why? ${second.stateName}` }).click();
    await expect(table).toContainText(second.actions[0].title);
    // Action map with a table alternative.
    const map = page.locator('#action-map');
    await expect(map.locator('.recharts-scatter-symbol').first()).toBeVisible();
    await map.getByRole('radio', { name: 'Table' }).click();
    await expect(map.locator('table')).toContainText('Off-grid first');
    // Zone scope keeps national ranks.
    await page.getByLabel('Geopolitical zone').selectOption({ label: 'North East' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('North East: insights & priorities');
    await expect(table.locator('tbody tr').filter({ hasText: /^\s*\d+/ })).not.toHaveCount(0);
  });

  test('overview and state profile surface the recommendations', async ({ page }) => {
    await page.goto('/');
    const panel = page.locator('#key-insights');
    await expect(panel.getByRole('heading', { name: /Key insights: what the data says to do/ })).toBeVisible();
    await expect(panel.getByRole('article')).toHaveCount(3);
    await page.getByRole('link', { name: /All insights & priorities/ }).click();
    await expect(page).toHaveURL(/\/insights/);

    const api = (await (await page.request.get('/api/v1/insights?stateId=24')).json()).data;
    await page.goto('/states/24');
    await expect(page.getByRole('heading', { name: 'Recommended actions' })).toBeVisible();
    await expect(page.getByText(`#${api.states[0].rank}`, { exact: true })).toBeVisible();
    if (api.states[0].actions.length) await expect(page.getByText(api.states[0].actions[0].title)).toBeVisible();
  });

  test('pages are server-rendered with real records, not loading placeholders', async ({ request }) => {
    // Raw HTML, before any JavaScript runs (what crawlers, link previews and slow devices see first).
    const checks: [string, RegExp[]][] = [
      ['/analytics', [/Lagos/, /Kano/]],
      ['/states', [/Lagos/, /Federal Capital Territory|FCT/]],
      ['/projects', [/NEIP-DEMO-001/]],
      ['/insights', [/Lagos|Kano/]],
      ['/', [/Lagos|Kano/]],
      ['/about', [/electricity_access_pct|Electricity access/i]],
    ];
    for (const [path, patterns] of checks) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const html = await res.text();
      for (const re of patterns) expect(html, `${path} should contain ${re}`).toMatch(re);
    }
  });
});
