import { expect, test } from '@playwright/test';

test('supports login, discovery, library twin, seat booking, eprint, book bot, and staff OTP release', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Student Demo Account/i }).click();
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

  // Book Discovery + Locate on Digital Twin
  await page.getByRole('link', { name: /Book Discovery/i }).click();
  await expect(page.getByRole('heading', { name: 'Book Discovery' })).toBeVisible();
  await page.getByPlaceholder(/Search title/i).fill('Algorithms');
  await expect(page.getByText(/Introduction to Algorithms/i)).toBeVisible();

  await page.getByRole('button', { name: /Locate/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Library Digital Twin' })).toBeVisible();
  await expect(page.getByTestId('twin-route-overlay')).toBeVisible();

  // Seat Pre-Booking
  await page.getByRole('link', { name: /Seat Pre-Booking/i }).click();
  await expect(page.getByRole('heading', { name: 'Seat Pre-Booking' })).toBeVisible();
  await page.getByRole('button', { name: /Book Seat/i }).first().click();
  await expect(page.getByText(/One seat per student per slot|Reserved/i)).toBeVisible();

  // E-Print Workflow
  await page.getByRole('link', { name: /E-Print Flow/i }).click();
  await expect(page.getByRole('heading', { name: 'E-Print Workflow' })).toBeVisible();
  await page.getByRole('button', { name: /Proceed to Simulated Payment/i }).click();
  await page.getByRole('button', { name: /Confirm Demo Payment/i }).click();
  await expect(page.getByText(/STAFF VERIFICATION OTP/i)).toBeVisible();
  await page.keyboard.press('Escape');

  // AI Book Bot
  await page.getByRole('link', { name: /AI Book Bot/i }).click();
  await expect(page.getByRole('heading', { name: /AI Book Advisor Bot/i })).toBeVisible();
  await page.getByPlaceholder(/Describe your interests/i).fill('machine learning');
  await page.getByRole('button', { name: /Send interest message/i }).click();
  await expect(page.getByText(/Pattern Recognition and Machine Learning/i)).toBeVisible();

  // Student route guard check
  await page.goto('/staff-management');
  await expect(page.getByText(/Librarian \/ Staff Authorization Required/i)).toBeVisible();

  // Sign out to /login and sign in as Staff to access Staff Portal
  await page.getByRole('button', { name: /Sign In as Librarian \/ Staff/i }).click();
  await page.getByRole('button', { name: /Library Staff Demo Account/i }).click();
  await expect(page.getByRole('heading', { name: /Librarian Command Center/i })).toBeVisible();
  await page.getByRole('link', { name: /Staff & Analytics/i }).click();
  await expect(page.getByRole('heading', { name: /Staff Portal/i })).toBeVisible();
});
