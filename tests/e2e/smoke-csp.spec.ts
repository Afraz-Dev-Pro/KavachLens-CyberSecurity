import { expect, test } from '@playwright/test';

test('production smoke flow stays local and reports no CSP or runtime errors', async ({ page }) => {
  const externalRequests: string[] = [];
  const runtimeErrors: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) externalRequests.push(request.url());
  });
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || /content security policy|refused to .*connect/i.test(message.text())) {
      runtimeErrors.push(message.text());
    }
  });

  const response = await page.goto('/');
  expect(response).not.toBeNull();
  const headers = await response!.allHeaders();
  expect(headers['content-security-policy']).toContain("connect-src 'none'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['permissions-policy']).toContain('camera=()');

  await page.getByRole('button', { name: /Fake KYC · Homoglyph/ }).click();
  await expect(page.getByLabel('Threat Verdict and Telemetry')).toBeVisible();
  await page.getByRole('button', { name: /Legit Bank Debit/ }).click();
  await expect(page.getByLabel('Threat Verdict and Telemetry')).toBeVisible();

  await page.getByRole('button', { name: /File \/ APK X-Ray/ }).click();
  await page.getByRole('button', { name: /Fake E-Challan \.pdf\.apk/ }).click();
  await expect(page.getByText(/Android APK|APK Container/i).first()).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: '3D Attack Path', exact: true }).click();
  const liteToggle = page.getByRole('button', { name: /2D Lite Mode/ });
  if (await liteToggle.isVisible()) {
    await liteToggle.click();
    await expect(page.getByText(/2D Lite Schematic Mode enabled/i)).toBeVisible();
  }

  await page.getByRole('button', { name: /India Action Kit/ }).click();
  await page.getByRole('switch', { name: /NCRP-Safe Redaction/ }).click();
  await page.getByRole('button', { name: /Local Triage telemetry/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  expect(externalRequests).toEqual([]);
  expect(runtimeErrors).toEqual([]);
});
