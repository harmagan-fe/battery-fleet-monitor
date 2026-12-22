import { expect, test } from '@playwright/test';

test('filters and sorts the fleet, and keeps the view after a reload', async ({ page }) => {
  await page.goto('/');
  const rows = page.getByRole('region', { name: 'Battery list' }).locator('tbody tr');
  await expect(rows).toHaveCount(36);

  await page.getByLabel('Site').selectOption('Harbor Yard');
  await expect(rows).toHaveCount(9);
  await page.getByRole('button', { name: 'Health' }).click();
  await expect(rows.first()).toContainText('BAT-014');

  await page.reload();
  await expect(rows).toHaveCount(9);
  await expect(page.getByRole('columnheader', { name: 'Health' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
});

test('lets you edit the middle of a search text', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox');
  await search.fill('BAT-4');
  await search.press('ArrowLeft');
  await search.pressSequentially('01');
  await expect(search).toHaveValue('BAT-014');
  await expect(page).toHaveURL(/q=BAT-014/);

  // Leaving through the navigation resets both the URL and the text.
  await page.getByRole('link', { name: 'Fleet' }).click();
  await expect(search).toHaveValue('');
});

test('goes from the list to a battery with the keyboard only', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'BAT-014' })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');

  await page.getByRole('searchbox').focus();
  await page.keyboard.type('014');
  await expect(page.getByText('Showing 1 of 36 batteries')).toBeVisible();

  // Site filter, scrollable table, 7 column headers, then the battery link.
  for (let i = 0; i < 10; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'BAT-014' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'BAT-014' })).toBeFocused();
});

test('shows history as charts and as a table', async ({ page }) => {
  await page.goto('/batteries/BAT-014');
  await expect(page.getByRole('img', { name: /^State of health, last 1h/ })).toBeVisible();

  await page.getByRole('radio', { name: '24 hours' }).check();
  await expect(page.getByRole('img', { name: /^State of health, last 24h/ })).toBeVisible();

  await page.getByText('Show state of health as a table').click();
  const cells = page.getByRole('region', { name: 'State of health data' }).getByRole('cell');
  await expect(cells.filter({ hasText: '67.4' }).first()).toBeVisible();
});

test('explains when a battery does not exist', async ({ page }) => {
  await page.goto('/batteries/BAT-999');
  await expect(page.getByRole('alert')).toContainText('No battery with id BAT-999');
});
