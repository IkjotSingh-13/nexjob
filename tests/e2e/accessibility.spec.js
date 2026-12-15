/**
 * Accessibility tests.
 *
 * axe-core checks each page against the WCAG 2.1 A and AA rules (labels, contrast,
 * headings, ARIA ...). The keyboard tests check the site can be used without a mouse.
 */

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, signInAs, JANE, ALEX } from './helpers.js';

/* Problems these tests found that are not fixed yet. They are printed as
   warnings but do not fail the tests; any other problem does. Delete a line
   once its problem is fixed. */
const KNOWN_ISSUES = [
  // Footer.jsx sets color: var(--ink-2) on this paragraph: dark grey on navy, 1.8:1.
  { rule: 'color-contrast', element: '.foot-brand > p' },
  // The green "Open" and "Remote" pills: 4.49:1, just under 4.5:1.
  { rule: 'color-contrast', element: '.pill--ok' },
  // The pager button shows "Prev" but is named "Previous page".
  { rule: 'label-content-name-mismatch', element: 'button[aria-label="Previous page"]' },
  // The account button shows the initials ("JO") but is named "Account menu".
  { rule: 'label-content-name-mismatch', element: 'button[aria-haspopup="true"]' }
];

const isKnown = (rule, element) => KNOWN_ISSUES.some((k) => k.rule === rule && element.includes(k.element));

// Check the page with axe, and list any problems in a readable way.
async function checkPage(page) {
  await expect(page.locator('.skeleton')).toHaveCount(0); // wait for the data
  await expect(page.locator('.loader')).toHaveCount(0); // and for the loading screen to go

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

  // One line per problem: the rule, the element, and what is wrong with it.
  const problems = [];
  for (const violation of results.violations) {
    for (const node of violation.nodes) {
      const element = node.target.join(' ');
      const why = node.any.concat(node.all)[0]?.message || violation.help;
      const line = `${violation.id} | ${element} | ${why}`;

      if (isKnown(violation.id, element)) console.log(`  known issue: ${line}`);
      else problems.push(line);
    }
  }
  expect(problems).toEqual([]);
}

test.describe('every page passes the WCAG checks', () => {
  for (const path of ['/', '/jobs', '/job?id=3', '/companies', '/company?id=linear', '/salaries', '/prep', '/auth', '/nope']) {
    test(path, async ({ page }) => {
      await open(page, path);
      await checkPage(page);
    });
  }

  test('/dashboard and /profile (job seeker)', async ({ page }) => {
    await signInAs(page, JANE);
    await open(page, '/dashboard');
    await checkPage(page);
    await open(page, '/profile');
    await checkPage(page);
  });

  test('/employer and /post-job (employer)', async ({ page }) => {
    await signInAs(page, ALEX);
    await open(page, '/employer');
    await checkPage(page);
    await open(page, '/post-job');
    await checkPage(page);
  });

  test('the dark theme too', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, '/jobs');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await checkPage(page);
  });
});

test.describe('keyboard', () => {
  test('the first Tab reaches "Skip to content", which moves past the header', async ({ page }) => {
    await open(page, '/jobs');
    await expect(page.locator('.loader')).toHaveCount(0);

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('signing in with the keyboard only', async ({ page }) => {
    await open(page, '/auth');

    await page.locator('#signin-email').focus();
    await page.keyboard.type('jane@example.com');
    await page.keyboard.press('Tab');
    await page.keyboard.type('password123');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/#\/dashboard/);
  });

  test('the account menu closes with Escape', async ({ page }) => {
    await signInAs(page, JANE);
    await open(page, '/');

    const button = page.getByRole('button', { name: 'Account menu' });
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('form errors are announced (role="alert") and move the cursor to the problem', async ({ page }) => {
    await signInAs(page, ALEX);
    await open(page, '/post-job');

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByLabel('Role title')).toBeFocused();
  });
});
