/**
 * Performance tests, run against the built site (as published), not the dev server.
 */

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { open } from './helpers.js';

test.use({ baseURL: 'http://localhost:5181/' }); // the built site (see playwright.config.js)

test('the REST API answers GET /jobs in under half a second', async ({ request }) => {
  const start = Date.now();
  const response = await request.get('http://localhost:3000/jobs');

  const ms = Date.now() - start;
  console.log(`GET /jobs answered in ${ms} ms`);
  expect(response.ok()).toBe(true);
  expect(ms).toBeLessThan(500);
});

test('the job board shows its roles within 2 seconds', async ({ page }) => {
  const start = Date.now();
  await open(page, '/jobs');
  await expect(page.locator('.board-count')).toContainText('28 roles');

  const ms = Date.now() - start;
  console.log(`Board showed its roles in ${ms} ms`);
  expect(ms).toBeLessThan(2000);
});

test('ticking a filter updates the results within half a second', async ({ page }) => {
  await open(page, '/jobs');
  await expect(page.locator('.board-count')).toContainText('28 roles');

  const start = Date.now();
  await page.getByLabel('Remote only').check();
  await expect(page.locator('.board-count')).toContainText('11 roles');

  const ms = Date.now() - start;
  console.log(`Filter applied in ${ms} ms`);
  expect(ms).toBeLessThan(500);
});

test('the page itself (HTML, CSS and scripts) is ready within 1.5 seconds', async ({ page }) => {
  await open(page, '/');

  // The browser's own timing of the page load.
  const loadTime = await page.evaluate(() => {
    const [timing] = performance.getEntriesByType('navigation');
    return timing.domContentLoadedEventEnd - timing.startTime;
  });

  console.log(`Page ready in ${Math.round(loadTime)} ms`);
  expect(loadTime).toBeLessThan(1500);
});

test('the JavaScript sent to the browser stays under 150 KB (compressed)', () => {
  const folder = new URL('../../dist-test/assets/', import.meta.url);
  const scripts = fs.readdirSync(folder).filter((name) => name.endsWith('.js'));

  // Servers send scripts gzip-compressed, so that is the size a visitor downloads.
  let bytes = 0;
  let compressed = 0;
  for (const name of scripts) {
    const file = fs.readFileSync(new URL(name, folder));
    bytes += file.length;
    compressed += zlib.gzipSync(file).length;
  }

  const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
  console.log(`JavaScript: ${kb(bytes)} on disk, ${kb(compressed)} compressed, in ${scripts.length} file(s)`);
  expect(compressed).toBeLessThan(150 * 1024);
});
