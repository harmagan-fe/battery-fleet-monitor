import { expect, test } from '@playwright/test';

test('acknowledges an alert', async ({ page }) => {
  await page.goto('/alerts');
  const name = 'Acknowledge State of health alert for BAT-030';
  await page.getByRole('button', { name }).click();

  const message = page.getByText('Acknowledged state of health alert for BAT-030.');
  await expect(message).toBeVisible();
  await expect(message).toBeFocused();
  await expect(page.getByRole('button', { name })).toHaveCount(0);

  await page.getByRole('radio', { name: 'Acknowledged' }).click();
  await expect(page.getByRole('row', { name: /BAT-030/ })).toContainText('State of health');
});
