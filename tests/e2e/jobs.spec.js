/**
 * The job board: search, filters, sorting, pages, and opening a role.
 */

import { test, expect } from '@playwright/test';
import { open } from './helpers.js';

// "28 roles · page 1 of 4" above the results.
const count = (page) => page.locator('.board-count');

// The job titles shown on the page, top to bottom.
const titles = (page) => page.locator('.job-title');

test.beforeEach(async ({ page }) => {
  await open(page, '/jobs');
  await expect(count(page)).toContainText('28 roles');
});

test('shows 8 roles a page, over 4 pages', async ({ page }) => {
  await expect(count(page)).toContainText('page 1 of 4');
  await expect(titles(page)).toHaveCount(8);
});

test('the pager moves between pages', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();

  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(count(page)).toContainText('page 2 of 4');
  await expect(page).toHaveURL(/page=2/);

  await page.getByRole('button', { name: 'Page 4' }).click();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await expect(titles(page)).toHaveCount(4); // 28 = 8 + 8 + 8 + 4
});

test('searching for a word', async ({ page }) => {
  await page.getByLabel('Role, skill or company').fill('design');
  await page.getByRole('button', { name: 'Search' }).click();

  await expect(count(page)).toContainText('5 roles');
  await expect(page).toHaveURL(/q=design/);
});

test('searching for a place', async ({ page }) => {
  await page.getByLabel('Location').fill('remote');
  await page.getByRole('button', { name: 'Search' }).click();

  await expect(count(page)).toContainText('11 roles');
});

test('the remote filter, its chip, and clearing it', async ({ page }) => {
  await page.getByLabel('Remote only').check();
  await expect(count(page)).toContainText('11 roles');

  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expect(count(page)).toContainText('28 roles');
  await expect(page.getByLabel('Remote only')).not.toBeChecked();
});

test('ticking a discipline', async ({ page }) => {
  await page.getByLabel('Design', { exact: true }).check();
  await expect(count(page)).not.toContainText('28 roles');

  for (const card of await page.locator('.job-pay .tick').all()) {
    await expect(card).toContainText('Design');
  }
});

test('sorting by pay, high to low', async ({ page }) => {
  await page.getByLabel('Sort').selectOption({ label: 'Pay, high to low' });
  await expect(titles(page).first()).toHaveText('Machine Learning Engineer');
});

test('when nothing matches, a message and a way out', async ({ page }) => {
  await page.getByLabel('Role, skill or company').fill('underwater basket weaving');
  await page.getByRole('button', { name: 'Search' }).click();

  await expect(page.getByRole('heading', { name: 'No roles match those filters' })).toBeVisible();

  await page.getByRole('button', { name: 'Clear all filters' }).last().click();
  await expect(count(page)).toContainText('28 roles');
});

test('the filters are kept in the address, so a search can be shared', async ({ page }) => {
  await open(page, '/jobs?q=react&remote=1');

  await expect(page.getByLabel('Role, skill or company')).toHaveValue('react');
  await expect(page.getByLabel('Remote only')).toBeChecked();
});

test('opening a role from the board', async ({ page }) => {
  const first = titles(page).first();
  const title = await first.textContent();

  await first.getByRole('link').click();

  await expect(page).toHaveURL(/#\/job\?id=\d+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
});
