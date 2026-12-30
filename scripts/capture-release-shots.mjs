import { spawn } from 'node:child_process';
import { get } from 'node:http';
import { chromium } from '@playwright/test';

const port = 4179;
const baseURL = `http://127.0.0.1:${port}/`;
const server = spawn(process.execPath, ['./node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
});

let browser;
try {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const ready = await new Promise((resolve, reject) => {
        const request = get(baseURL, (response) => {
          response.resume();
          resolve(response.statusCode === 200);
        });
        request.on('error', reject);
      });
      if (ready) break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Local Triage telemetry/ }).click();
  await page.getByRole('dialog').waitFor({ state: 'visible' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/screenshots/v2-06-privacy-telemetry-popover.png' });

  await page.getByRole('button', { name: /Local Triage telemetry/ }).click();
  await page.getByRole('button', { name: 'Rules & Eval Lab', exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/screenshots/v2-09-eval-lab-matrix.png', fullPage: true });
} finally {
  await browser?.close();
  server.kill();
}
