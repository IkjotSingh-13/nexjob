/**
 * Security tests: who can open which page, what is stored, and whether text
 * from the API can run as code (cross-site scripting).
 */

import { test, expect } from '@playwright/test';
import { open, signInAs, JANE, ALEX } from './helpers.js';

const API = 'http://localhost:3000';

test.describe('private pages', () => {
  for (const path of ['/dashboard', '/profile', '/employer', '/post-job']) {
    test(`${path} sends a signed-out visitor to sign in`, async ({ page }) => {
      await open(page, path);

      await expect(page).toHaveURL(/#\/auth\?next=/);
      await expect(page.locator('#panel-signin')).toBeVisible();
    });
  }

  test('a job seeker cannot open the employer pages', async ({ page }) => {
    await signInAs(page, JANE);

    for (const path of ['/employer', '/post-job']) {
      await open(page, path);
      await expect(page.getByRole('alert')).toHaveText(
        'That page is for employer accounts. Sign in with one, or create one below.'
      );
    }
  });

  test('an employer cannot open the job seeker pages', async ({ page }) => {
    await signInAs(page, ALEX);

    for (const path of ['/dashboard', '/profile']) {
      await open(page, path);
      await expect(page.getByRole('alert')).toHaveText(
        'That page is for job seeker accounts. Sign in with one, or create one below.'
      );
    }
  });

  test("a job seeker only sees their own applications, not other people's", async ({ page }) => {
    await page.addInitScript(() => {
      const someoneElse = { id: 'x', jobId: 1, userId: 'u-sam', jobTitle: 'Frontend Engineer', stage: 'applied', history: [] };
      localStorage.setItem('nexjob:v2:applications', JSON.stringify([someoneElse]));
    });
    await signInAs(page, JANE);

    await open(page, '/dashboard');
    await expect(page.locator('#applications')).not.toContainText('Frontend Engineer');
  });
});

test.describe('stored data', () => {
  test('the password is not kept in the session after signing in', async ({ page }) => {
    await open(page, '/auth');
    await page.locator('#panel-signin').getByRole('button', { name: 'Fill seeker' }).click();
    await page.locator('#panel-signin').getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/#\/dashboard/);

    const session = await page.evaluate(() => localStorage.getItem('nexjob:v2:session'));
    expect(session).toContain('jane@example.com');
    expect(session).not.toContain('password');
  });
});

test.describe('cross-site scripting (XSS)', () => {
  test('HTML in a job from the API is shown as text, never run', async ({ page, request }) => {
    const attack = '<img src=x onerror="window.hacked=true">';

    // A job whose text is HTML, saved straight into the API.
    const response = await request.post(`${API}/jobs`, {
      data: {
        title: attack,
        summary: '<script>window.hacked=true</script>',
        companyId: 'linear',
        location: '<b>Berlin</b>',
        discipline: 'Engineering',
        level: 'Senior',
        type: 'Full-time',
        remote: false,
        salaryMin: 100000,
        salaryMax: 120000,
        tags: ['<i>Go</i>'],
        responsibilities: ['<a href="javascript:window.hacked=true">click</a>'],
        requirements: [],
        postedHoursAgo: 0
      }
    });
    const job = await response.json();

    try {
      let dialogOpened = false;
      page.on('dialog', (dialog) => {
        dialogOpened = true;
        dialog.dismiss();
      });

      await open(page, `/job?id=${job.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(attack); // the text itself
      await expect(page.locator('main img[src="x"]')).toHaveCount(0); // not an image

      await open(page, '/jobs');
      await expect(page.locator('.board-count')).toContainText('29 roles');

      expect(await page.evaluate(() => window.hacked)).toBeUndefined();
      expect(dialogOpened).toBe(false);
    } finally {
      await request.delete(`${API}/jobs/${job.id}`); // tidy up, even if the test fails
    }
  });

  test('HTML typed into the profile is shown as text', async ({ page }) => {
    await signInAs(page, JANE);
    await open(page, '/profile');

    await page.getByLabel('Add a skill').fill('<img src=x onerror="window.hacked=true">');
    await page.getByLabel('Add a skill').press('Enter');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await page.reload();

    await expect(page.locator('.skill-chip')).toContainText('<img src=x');
    expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  });
});
