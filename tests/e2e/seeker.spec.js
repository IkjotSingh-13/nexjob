/**
 * What a signed-in job seeker does: save roles, apply, edit the profile, set alerts.
 */

import { test, expect } from '@playwright/test';
import { open, signInAs, toastText, JANE } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await signInAs(page, JANE);
});

test('saving a role puts it on the dashboard', async ({ page }) => {
  await open(page, '/job?id=3');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Product Designer');

  const save = page.getByRole('button', { name: 'Save', exact: true });
  await save.click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await open(page, '/dashboard');
  await expect(page.locator('#saved')).toContainText('Product Designer');
});

test('saved roles are still saved after a reload', async ({ page }) => {
  await open(page, '/jobs');
  await page.getByRole('button', { name: /^Save .+ at / }).first().click();

  await page.reload();
  await expect(page.getByRole('button', { name: /^Remove .+ at / })).toHaveCount(1);
});

test('applying for a role, following it, and withdrawing', async ({ page }) => {
  await open(page, '/job?id=2');

  await expect(page.getByLabel('Full name')).toHaveValue('Jane Okafor'); // filled in from the account
  await page.getByLabel('Why this role').fill('I would love to work on this.');
  await page.getByRole('button', { name: 'Send application' }).click();

  await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled(); // waiting for the Promise
  await expect(toastText(page)).toContainText('Application sent');
  await expect(page.getByRole('heading', { name: 'Your application' })).toBeVisible();

  await open(page, '/dashboard');
  const pipeline = page.locator('#applications');
  await expect(pipeline).toContainText('Backend Engineer');

  await pipeline.getByRole('button', { name: 'Withdraw' }).click();
  await expect(pipeline).not.toContainText('Backend Engineer');
});

test('editing the profile, saving it, and finding it after a reload', async ({ page }) => {
  await open(page, '/profile');

  await page.getByLabel('Headline').fill('Frontend engineer who cares about accessibility');
  await page.getByLabel('Add a skill').fill('Rust');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.skill-chip')).toHaveText(['Rust×']);

  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(toastText(page)).toContainText('Profile saved');

  await page.reload();
  await expect(page.getByLabel('Headline')).toHaveValue('Frontend engineer who cares about accessibility');
  await expect(page.getByRole('button', { name: 'Remove Rust' })).toBeVisible();
});

test('the same skill cannot be added twice', async ({ page }) => {
  await open(page, '/profile');

  await page.getByLabel('Add a skill').fill('React');
  await page.getByLabel('Add a skill').press('Enter');
  await page.getByLabel('Add a skill').fill('react');
  await page.getByLabel('Add a skill').press('Enter');

  await expect(toastText(page)).toContainText('That skill is already on your profile');
  await expect(page.locator('.skill-chip')).toHaveCount(1);
});

test('the completeness meter goes up as the profile is filled in', async ({ page }) => {
  await open(page, '/profile');
  const score = page.locator('aside .figure');
  await expect(score).toHaveText('0%');

  await page.getByLabel('Headline').fill('Designer');
  await expect(score).toHaveText('15%'); // the headline weighs 2 of 13
});

test('creating, pausing and deleting a job alert', async ({ page }) => {
  await open(page, '/dashboard');
  const alerts = page.locator('#alerts');

  await alerts.getByLabel('Location').fill('London');
  await alerts.getByRole('button', { name: 'Create alert' }).click();
  await expect(alerts.getByRole('button', { name: 'Pause this alert' })).toBeVisible();

  await alerts.getByRole('button', { name: 'Pause this alert' }).click();
  await expect(alerts.getByRole('button', { name: 'Resume this alert' })).toBeVisible();

  await alerts.getByRole('button', { name: 'Delete this alert' }).click();
  await expect(alerts.getByRole('button', { name: 'Delete this alert' })).toHaveCount(0);
});

test('recommendations appear once the profile has skills', async ({ page }) => {
  await open(page, '/dashboard');
  await expect(page.getByRole('heading', { name: 'Tell us what you do' })).toBeVisible();

  await open(page, '/profile');
  await page.getByLabel('Add a skill').fill('Python');
  await page.getByLabel('Add a skill').press('Enter');
  await page.getByRole('button', { name: 'Save profile' }).click();

  await open(page, '/dashboard');
  await expect(page.locator('#recommended .rec-row').first()).toBeVisible();
  await expect(page.locator('#recommended .rec-row').first()).toContainText('match');
});
