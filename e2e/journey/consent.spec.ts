import { test, expect } from '@playwright/test';
import { mockBackend, fakeSession } from './fixtures';

// The consent gate is a fixed layer. It once rendered inside the animated
// page, which trapped it in a zero-height box: only its title showed.
test.use({ viewport: { width: 390, height: 844 } });

test('a new account sees the whole consent screen and can accept it', async ({ page }) => {
  await mockBackend(page);
  let accepted = false;
  await page.route('http://localhost:3000/api/account/consent', (route) => {
    if (route.request().method() === 'POST') accepted = true;
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { acceptedVersion: accepted ? '2026-01' : null, currentVersion: '2026-01' },
      }),
    });
  });
  await page.addInitScript((s) => {
    localStorage.setItem('sb-placeholder-auth-token', JSON.stringify(s));
    localStorage.setItem('i18nextLng', 'pt-BR');
  }, fakeSession());

  await page.goto('/dashboard');
  const checkbox = page.getByRole('checkbox');
  const accept = page.getByRole('button', { name: 'Concordar e continuar' });
  await expect(checkbox).toBeInViewport();
  await expect(accept).toBeInViewport();

  await checkbox.check();
  await accept.click();
  await expect(page.getByRole('heading', { name: 'Antes de começar' })).toHaveCount(0);
});
