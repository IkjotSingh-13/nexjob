/**
 * What a signed-in employer does: post a role through the REST API, close it,
 * reopen it, delete it, and move applicants along the pipeline.
 */

import { test, expect } from '@playwright/test';
import { open, signInAs, toastText, ALEX } from './helpers.js';

const API = 'http://localhost:3000';

test.beforeEach(async ({ page }) => {
  await signInAs(page, ALEX);
});

test.describe('posting a role: the checks on each step', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, '/post-job');
  });

  test('a title is required, and the cursor goes to it', async ({ page }) => {
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('alert')).toHaveText('Give the role a title.');
    await expect(page.getByLabel('Role title')).toBeFocused();
  });

  test('a location is required', async ({ page }) => {
    await page.getByLabel('Role title').fill('Platform Engineer');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('alert')).toHaveText('Say where the role is based.');
  });

  test('the salary band is required, and the ceiling cannot be below the floor', async ({ page }) => {
    await page.getByLabel('Role title').fill('Platform Engineer');
    await page.getByLabel('Location').fill('Berlin');
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('alert')).toHaveText('Both ends of the salary band are required.');

    await page.getByLabel('Floor').fill('190000');
    await page.getByLabel('Ceiling').fill('150000');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('alert')).toHaveText('The ceiling has to be at or above the floor.');
  });
});

test('a role from posting to deleting, saved through the REST API', async ({ page, request }) => {
  // 1. Post it with the three-step form.
  await open(page, '/post-job');
  await page.getByLabel('Role title').fill('Platform Engineer');
  await page.getByLabel('Location').fill('Berlin');
  await page.getByLabel('This role can be done remotely').check();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('Floor').fill('150000');
  await page.getByLabel('Ceiling').fill('190000');
  await page.getByLabel('One-line summary').fill('Run the platform.');
  await page.getByLabel('Skills').fill('Go, Kubernetes');
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Check it over' })).toBeVisible();
  await page.getByRole('button', { name: 'Publish role' }).click();

  // 2. It is saved (POST /jobs) and its page opens.
  await expect(page).toHaveURL(/#\/job\?id=29/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Platform Engineer');
  await expect(toastText(page)).toContainText('Role published');

  const saved = await (await request.get(`${API}/jobs/29`)).json();
  expect(saved).toMatchObject({ title: 'Platform Engineer', companyId: 'linear', remote: true, postedBy: 'u-alex' });

  // 3. Close it (PATCH /jobs/29).
  await open(page, '/employer');
  const posting = page.locator('details.acc', { hasText: 'Platform Engineer' });
  await posting.locator('summary').click();
  await posting.getByRole('button', { name: 'Close this role' }).click();

  await expect(toastText(page)).toContainText('Role closed');
  await expect(posting.locator('summary')).toContainText('Closed');
  expect((await (await request.get(`${API}/jobs/29`)).json()).status).toBe('closed');

  // 4. Reopen it.
  await posting.getByRole('button', { name: 'Reopen this role' }).click();
  await expect(toastText(page)).toContainText('Role reopened');
  expect((await (await request.get(`${API}/jobs/29`)).json()).status).toBe('open');

  // 5. Delete it (DELETE /jobs/29), saying yes to "are you sure?".
  page.once('dialog', (dialog) => dialog.accept());
  await posting.getByRole('button', { name: 'Delete' }).click();

  await expect(toastText(page)).toContainText('Posting deleted');
  await expect(page.locator('details.acc', { hasText: 'Platform Engineer' })).toHaveCount(0);
  expect((await request.get(`${API}/jobs/29`)).status()).toBe(404);
});

test('saying no to "are you sure?" keeps the role', async ({ page, request }) => {
  const job = await (
    await request.post(`${API}/jobs`, {
      data: { title: 'Keep Me', companyId: 'linear', location: 'Paris', salaryMin: 1, salaryMax: 2, postedBy: 'u-alex', tags: [] }
    })
  ).json();

  await open(page, '/employer');
  const posting = page.locator('details.acc', { hasText: 'Keep Me' });
  await posting.locator('summary').click();

  page.once('dialog', (dialog) => dialog.dismiss());
  await posting.getByRole('button', { name: 'Delete' }).click();

  await expect(posting).toBeVisible();
  expect((await request.get(`${API}/jobs/${job.id}`)).ok()).toBe(true);

  await request.delete(`${API}/jobs/${job.id}`); // tidy up
});

test('moving an applicant to the next stage', async ({ page }) => {
  // One application for job 22 (a Linear role), as if a seeker had applied.
  await page.addInitScript(() => {
    if (localStorage.getItem('nexjob:v2:applications')) return;
    const application = {
      id: 'app-test',
      jobId: 22,
      userId: 'u-sam',
      jobTitle: 'Growth Product Manager',
      companyId: 'linear',
      name: 'Sam Lee',
      email: 'sam@example.com',
      stage: 'applied',
      appliedAt: new Date().toISOString(),
      history: [{ stage: 'applied', at: new Date().toISOString() }]
    };
    localStorage.setItem('nexjob:v2:applications', JSON.stringify([application]));
  });

  await open(page, '/employer');
  const pipeline = page.locator('#pipeline');
  await expect(pipeline).toContainText('Sam Lee');

  await pipeline.getByLabel('Application stage').selectOption('interview');
  await expect(toastText(page)).toContainText('Moved to interview');

  const stage = await page.evaluate(() => JSON.parse(localStorage.getItem('nexjob:v2:applications'))[0].stage);
  expect(stage).toBe('interview');
});
