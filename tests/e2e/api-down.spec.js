/**
 * What happens when the REST API is not running.
 * page.route() blocks every request to it, as if `npm run api` had been stopped.
 */

import { test, expect } from '@playwright/test';
import { open, signInAs, toastText, watchErrors, ALEX } from './helpers.js';

const API = 'http://localhost:3000';

// From now on, every request this page makes to the API fails.
const stopApi = (page) => page.route(`${API}/**`, (route) => route.abort());

test('the board still works, from the JSON files', async ({ page }) => {
  const errors = watchErrors(page);
  await stopApi(page);

  await open(page, '/jobs');
  await expect(page.locator('.board-count')).toContainText('28 roles');

  // Only the blocked requests themselves are logged as errors, nothing else breaks.
  expect(errors.filter((text) => !text.includes('Failed to load resource'))).toEqual([]);
});

test('publishing a role says the API must be started', async ({ page }) => {
  await signInAs(page, ALEX);
  await open(page, '/post-job');
  await stopApi(page);

  await page.getByLabel('Role title').fill('Platform Engineer');
  await page.getByLabel('Location').fill('Berlin');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Floor').fill('150000');
  await page.getByLabel('Ceiling').fill('190000');
  await page.getByLabel('One-line summary').fill('Run the platform.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Publish role' }).click();

  await expect(page.getByRole('alert')).toHaveText(
    'The role could not be saved. Start the REST API (npm run api) and try again.'
  );
  await expect(page.getByRole('button', { name: 'Publish role' })).toBeEnabled(); // can try again
});

test('closing a role says the API could not be reached, and changes nothing', async ({ page, request }) => {
  const job = await (
    await request.post(`${API}/jobs`, {
      data: { title: 'Offline Test', companyId: 'linear', location: 'Paris', salaryMin: 1, salaryMax: 2, postedBy: 'u-alex', tags: [] }
    })
  ).json();

  try {
    await signInAs(page, ALEX);
    await open(page, '/employer');
    const posting = page.locator('details.acc', { hasText: 'Offline Test' });
    await posting.locator('summary').click();

    await stopApi(page);
    await posting.getByRole('button', { name: 'Close this role' }).click();

    await expect(toastText(page)).toContainText('Could not reach the REST API. Start it with npm run api.');
    await expect(posting.locator('summary')).toContainText('Open');
  } finally {
    await request.delete(`${API}/jobs/${job.id}`);
  }
});
