import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@neip.local';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? '';

test.describe('administration', () => {
  test.skip(!PASSWORD, 'Set E2E_ADMIN_PASSWORD to run admin end-to-end tests');

  test('admin area requires sign-in', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
    await page.getByLabel('Email address').fill(EMAIL);
    await page.getByLabel('Password').fill('definitely-wrong');
    await page.getByRole('button', { name: /Sign in/ }).click();
    await expect(page.locator('form [role=alert]')).toContainText('incorrect');
  });

  test('upload a CSV, review errors, import valid rows, see it on the dashboard, then delete it', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(EMAIL);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: /Sign in/ }).click();
    await expect(page.getByRole('heading', { name: 'Data administration' })).toBeVisible();

    await page.getByRole('link', { name: 'Upload dataset' }).first().click();
    // Client-side validation before anything is sent.
    await page.getByRole('button', { name: /Upload and validate/ }).click();
    await expect(page.getByText('Choose a file to upload')).toBeVisible();
    await expect(page.getByText('Describe where the data comes from')).toBeVisible();

    const csv = [
      'state,state_code,population_millions,electricity_access_pct,grid_supply_reliability_pct,clean_cooking_access_pct,mini_grid_sites,solar_public_facility_projects,average_tariff_ngn_kwh,reporting_year,data_status',
      'Lagos,NG-24,8,70,60,30,10,20,70,2019,SYNTHETIC e2e test',
      'Kano,NG-19,6,150,25,75,37,119,91,2019,SYNTHETIC e2e test',
      'Abuja,NG-37,9,65,40,50,5,10,60,2019,SYNTHETIC e2e test',
    ].join('\n');
    await page.locator('input[type=file]').setInputFiles({ name: 'e2e-indicators-2019.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByTestId('selected-file-name')).toHaveText('e2e-indicators-2019.csv');
    await expect(page.getByTestId('selected-file-size')).toContainText('B');
    await page.getByLabel(/^Source/).fill('Playwright end-to-end test');
    await page.getByLabel('Reporting year', { exact: true }).fill('2019');
    await page.getByRole('button', { name: /Upload and validate/ }).click();

    await expect(page).toHaveURL(/\/admin\/datasets\/\d+\?uploaded=1/);
    await expect(page.getByText('Validation errors')).toBeVisible();
    const report = page.locator('#validation-report');
    await expect(report).toContainText('electricity_access_pct');
    await expect(report).toContainText('must be between 0 and 100');
    await expect(report.locator('tbody tr').first()).toContainText('3');
    await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();

    // All-or-nothing is blocked; choose valid rows only.
    await expect(page.getByRole('button', { name: /Import 3 rows/ })).toBeDisabled();
    await page.getByLabel(/Valid rows only/).check();
    await page.getByRole('button', { name: /Import 2 rows/ }).click();
    await page.getByRole('button', { name: 'Import now' }).click();
    await expect(page.getByText(/Import complete/)).toBeVisible();
    await expect(page.getByText(/2 created/)).toBeVisible();

    // The public API now has the 2019 reporting year.
    const meta = await (await page.request.get('/api/v1/meta')).json();
    expect(meta.data.reportingYears).toContain(2019);

    // Delete with confirmation, which removes the imported records.
    await page.getByRole('button', { name: /Delete dataset/ }).click();
    await expect(page.getByRole('dialog')).toContainText('2 imported records');
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(/\/admin\/datasets$/);
    const after = await (await page.request.get('/api/v1/meta')).json();
    expect(after.data.reportingYears).not.toContain(2019);

    await page.getByRole('link', { name: 'Import logs' }).click();
    await expect(page.locator('tbody')).toContainText('e2e-indicators-2019.csv');

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login\?signedOut=1/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);
  });

  test('upload the real XLSX workbook, preview it, switch worksheet, then discard it without importing', async ({ page }) => {
    const workbook = readFileSync(path.resolve(__dirname, '../../data/NEIP_developer_test_dataset.xlsx'));
    await page.goto('/login');
    await page.getByLabel('Email address').fill(EMAIL);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: /Sign in/ }).click();
    await expect(page.getByRole('heading', { name: 'Data administration' })).toBeVisible();

    await page.getByRole('link', { name: 'Upload dataset' }).first().click();
    await page.locator('input[type=file]').setInputFiles({ name: 'NEIP_developer_test_dataset.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: workbook });
    await page.getByLabel(/^Source/).fill('Playwright XLSX test');
    await page.getByLabel('Reporting year', { exact: true }).fill('2025');
    await page.getByRole('button', { name: /Upload and validate/ }).click();

    // The state worksheet is chosen automatically and all 37 rows validate.
    await expect(page).toHaveURL(/\/admin\/datasets\/\d+\?uploaded=1/);
    await expect(page.getByText(/worksheet “State_Indicators”/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();
    // The seeded data already holds these rows: importing is blocked until a duplicate strategy is chosen.
    await expect(page.getByText('37 rows match records already in the database')).toBeVisible();
    await expect(page.getByRole('button', { name: /Import 37 rows/ })).toBeDisabled();
    await page.getByLabel(/Skip — keep existing records/).check();
    await expect(page.getByRole('button', { name: /Import 37 rows/ })).toBeEnabled();

    // Switch to the project worksheet and re-validate as energy projects.
    await page.getByLabel('Worksheet').selectOption('Demo_Project_Records');
    await page.getByLabel('Dataset type').selectOption('ENERGY_PROJECTS');
    await page.getByRole('button', { name: 'Re-validate' }).click();
    await expect(page.getByText(/worksheet “Demo_Project_Records”/)).toBeVisible();
    await expect(page.getByText('60 rows match records already in the database')).toBeVisible();
    await expect(page.getByRole('button', { name: /Import 60 rows/ })).toBeDisabled();

    // Not imported (it would duplicate the seeded data): delete the upload instead.
    await page.getByRole('button', { name: /Delete dataset/ }).click();
    await expect(page.getByRole('dialog')).toContainText('No imported records belong to it');
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(/\/admin\/datasets$/);
  });
});
