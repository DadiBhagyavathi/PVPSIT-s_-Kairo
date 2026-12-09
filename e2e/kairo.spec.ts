import { expect, test } from '@playwright/test';

test('supports login, discovery, library twin, and student route guard', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Student Demo Account/i }).click();
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

  await page.getByRole('link', { name: /Book Discovery/i }).click();
  await expect(page.getByRole('heading', { name: 'Book Discovery' })).toBeVisible();
  await page.getByPlaceholder(/Search title/i).fill('Algorithms');
  await expect(page.getByText(/Introduction to Algorithms/i)).toBeVisible();

  await page.getByRole('button', { name: /Locate/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Library Digital Twin' })).toBeVisible();
  await expect(page.getByTestId('twin-route-overlay')).toBeVisible();

  // Verify student cannot access staff portal directly
  await page.goto('/staff-management');
  await expect(page.getByText(/Staff Authorization Required/i)).toBeVisible();
});
