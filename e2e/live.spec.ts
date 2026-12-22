import { expect, test } from '@playwright/test';

test('updates values without a reload, and stops while paused', async ({ page }) => {
  await page.goto('/batteries/BAT-001');
  const lastReading = page.locator('.facts div', { hasText: 'Last reading' }).locator('dd');
  await expect(lastReading).toBeVisible();
  const initial = await lastReading.innerText();
  await expect(lastReading).not.toHaveText(initial);

  await page.getByRole('button', { name: 'Pause updates' }).click();
  await expect(page.getByText('Updates paused')).toBeVisible();
  const paused = await lastReading.innerText();
  await page.waitForTimeout(2500);
  await expect(lastReading).toHaveText(paused);

  await page.getByRole('button', { name: 'Resume updates' }).click();
  await expect(lastReading).not.toHaveText(paused);
});

test('says when the connection is lost and recovers by itself', async ({ page }) => {
  await page.route('**/api/stream', (route) => route.fulfill({ status: 502 }));
  await page.goto('/');
  await expect(page.getByText('Connection lost, reconnecting')).toBeVisible();
  // The REST data is still there while the stream is down.
  await expect(page.getByRole('link', { name: 'BAT-014' })).toBeVisible();

  await page.unroute('**/api/stream');
  await expect(page.getByText('Live', { exact: true })).toBeVisible({ timeout: 15_000 });
});
