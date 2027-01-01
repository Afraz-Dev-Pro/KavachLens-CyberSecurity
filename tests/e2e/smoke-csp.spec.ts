import { readFile } from 'node:fs/promises';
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
  await expect(page.getByText(/NO KNOWN SIGNALS/i).first()).toBeVisible();
  await expect(page.getByText(/Unverified Context Cue/i).first()).toBeVisible();

  await page.getByRole('button', { name: /File \/ APK X-Ray/ }).click();
  await page.getByRole('button', { name: /Fake E-Challan \.pdf\.apk/ }).click();
  await expect(page.getByText(/Android APK|APK Container/i).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/RECEIVE_SMS/i).first()).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: '3D Attack Path', exact: true }).click();
  const liteToggle = page.getByRole('button', { name: /2D Lite Mode/ });
  if (await liteToggle.isVisible()) {
    await liteToggle.click();
    await expect(page.getByText(/2D Lite Schematic Mode enabled/i)).toBeVisible();
  }

  // Tab 3: Toggle to Held-Out Benchmark (N=36) and verify provenance disclosure
  await page.getByRole('button', { name: /Rules & Eval Lab/i }).click();
  await page.getByRole('tab', { name: /Held-Out Benchmark \(N=36\)/i }).click();
  await expect(page.getByText(/provenance|synthetic|held-out/i).first()).toBeVisible();

  // Tab 4: Enable NCRP-safe redaction, verify downloaded .txt report strips #$@^*
  await page.getByRole('button', { name: /India Action Kit/ }).click();
  const ncrpSwitch = page.getByRole('switch', { name: /NCRP-Safe Redaction/ });
  const isChecked = await ncrpSwitch.getAttribute('aria-checked');
  if (isChecked !== 'true') {
    await ncrpSwitch.click();
  }
  await page.getByLabel('Suspect Phone / SMS Header / UPI ID').fill('scammer@okaxis #urgent ^test *now $100');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Download \.txt Report/i }).click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const downloadedText = await readFile(downloadPath!, 'utf8');
  expect(downloadedText.length).toBeGreaterThan(20);
  expect(downloadedText).not.toMatch(/[#$@^*]/);

  await page.getByRole('button', { name: /Local Triage telemetry/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  // Verify zero horizontal overflow on mobile viewport (375x812)
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(150);
  const mobileOverflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.innerWidth);

  expect(externalRequests).toEqual([]);
  expect(runtimeErrors).toEqual([]);
});
