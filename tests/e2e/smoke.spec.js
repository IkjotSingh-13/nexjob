/**
 * Smoke tests: every page opens, shows its heading, and logs no errors.
 */

import { test, expect } from '@playwright/test';
import { open, watchErrors, signInAs, JANE, ALEX } from './helpers.js';

const PUBLIC_PAGES = [
  '/',
  '/jobs',
  '/jobs?page=2',
  '/job?id=3',
  '/companies',
  '/company?id=linear',
  '/salaries',
  '/prep',
  '/prep?company=stripe',
  '/auth',
  '/auth?tab=register&role=employer'
];

for (const path of PUBLIC_PAGES) {
  test(`${path} opens with no errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, path);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/Nexjob/);
    await expect(page.locator('.skeleton')).toHaveCount(0); // the data has loaded
    expect(errors).toEqual([]);
  });
}

test('the job seeker pages open with no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await signInAs(page, JANE);

  await open(page, '/dashboard');
  await expect(page.getByRole('heading', { name: 'Your pipeline' })).toBeVisible();

  await open(page, '/profile');
  await expect(page.getByRole('heading', { level: 1, name: 'What you do' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('the employer pages open with no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await signInAs(page, ALEX);

  await open(page, '/employer');
  await expect(page.getByRole('heading', { level: 1, name: 'Linear' })).toBeVisible();

  await open(page, '/post-job');
  await expect(page.getByRole('heading', { level: 1, name: 'Post a role' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('an unknown address shows the 404 page', async ({ page }) => {
  await open(page, '/no-such-page');
  await expect(page.getByRole('heading', { name: 'Off the scale.' })).toBeVisible();
});

test('a job that does not exist says so', async ({ page }) => {
  await open(page, '/job?id=999');
  await expect(page.getByText('That role is not on the board')).toBeVisible();
});

test('the home page shows the live numbers from the REST API', async ({ page }) => {
  await open(page, '/');
  await expect(page.getByText('28 open roles · 12 companies · sample data')).toBeVisible();
});

test('the theme choice is remembered after a reload', async ({ page }) => {
  await open(page, '/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');

  await page.getByRole('button', { name: /Switch to (dark|light) theme/ }).click();
  await expect(html).not.toHaveAttribute('data-theme', before);

  await page.reload();
  await expect(html).not.toHaveAttribute('data-theme', before);
});
