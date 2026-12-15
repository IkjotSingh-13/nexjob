/**
 * Responsive tests: the site on a phone-sized screen.
 */

import { test, expect } from '@playwright/test';
import { open } from './helpers.js';

test.use({ viewport: { width: 390, height: 844 } }); // an iPhone-sized screen

for (const path of ['/', '/jobs', '/job?id=3', '/companies', '/salaries', '/prep', '/auth']) {
  test(`${path} fits the screen, with no sideways scrolling`, async ({ page }) => {
    await open(page, path);
    await expect(page.locator('.skeleton')).toHaveCount(0);

    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(tooWide).toBe(false);
  });
}

test('the menu button opens the menu, and Escape closes it', async ({ page }) => {
  await open(page, '/');

  const burger = page.getByRole('button', { name: 'Open menu' });
  await expect(burger).toBeVisible();
  await burger.click();

  const menu = page.getByRole('complementary', { name: 'Menu' });
  await expect(menu.getByRole('link', { name: 'Companies' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(burger).toHaveAttribute('aria-expanded', 'false');
  await expect(burger).toBeFocused(); // focus goes back where it was
});

test('a link in the menu goes to that page', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('complementary', { name: 'Menu' }).getByRole('link', { name: 'Companies' }).click();

  await expect(page).toHaveURL(/#\/companies/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Companies hiring');
});

test('on the board, the filters open as a sheet and close again', async ({ page }) => {
  await open(page, '/jobs');
  await expect(page.locator('.board-count')).toContainText('28 roles');

  await page.locator('.filters-open').click();
  await expect(page.getByLabel('Remote only')).toBeVisible();

  await page.getByLabel('Remote only').check();
  await page.getByRole('button', { name: 'Close filters' }).click();

  await expect(page.locator('.board-count')).toContainText('11 roles');
  await expect(page.locator('.filters')).not.toHaveClass(/is-open/);
});
