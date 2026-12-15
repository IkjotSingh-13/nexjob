/**
 * Signing in, creating an account and signing out, through the real forms.
 */

import { test, expect } from '@playwright/test';
import { open, toastText } from './helpers.js';

test.describe('sign in', () => {
  test('a wrong password shows an error, and the button works again', async ({ page }) => {
    await open(page, '/auth');
    const form = page.locator('#panel-signin');

    await form.getByLabel('Email address').fill('jane@example.com');
    await form.getByLabel('Password').fill('not-the-password');
    await form.getByRole('button', { name: 'Sign in' }).click();

    // While the Promise is waiting, the button is disabled.
    await expect(form.getByRole('button', { name: 'Signing in…' })).toBeDisabled();

    // When it rejects: the error shows, and .finally() turns the button back on.
    await expect(page.getByRole('alert')).toHaveText('That password does not match.');
    await expect(form.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  test('the demo job seeker signs in, lands on the dashboard, and signs out', async ({ page }) => {
    await open(page, '/auth');
    const form = page.locator('#panel-signin');

    await form.getByRole('button', { name: 'Fill seeker' }).click();
    await form.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/#\/dashboard/);
    await expect(toastText(page)).toContainText('Signed in as Jane Okafor');

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
    const session = await page.evaluate(() => localStorage.getItem('nexjob:v2:session'));
    expect(session).toBeNull();
  });

  test('the demo employer lands on the employer dashboard', async ({ page }) => {
    await open(page, '/auth');
    const form = page.locator('#panel-signin');

    await form.getByRole('button', { name: 'Fill employer' }).click();
    await form.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/#\/employer/);
    await expect(page.getByRole('heading', { level: 1, name: 'Linear' })).toBeVisible();
  });

  test('after signing in, the visitor goes back to the page they wanted', async ({ page }) => {
    await open(page, '/job?id=3');
    await page.getByRole('link', { name: 'Sign in to apply' }).click();

    const form = page.locator('#panel-signin');
    await form.getByRole('button', { name: 'Fill seeker' }).click();
    await form.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/#\/job\?id=3/);
    await expect(page.getByRole('button', { name: 'Send application' })).toBeVisible();
  });
});

test.describe('create account', () => {
  test('a new job seeker can register', async ({ page }) => {
    await open(page, '/auth?tab=register');
    const form = page.locator('#panel-register');

    await form.getByLabel('Full name').fill('Kim Park');
    await form.getByLabel('Email address').fill('kim@example.com');
    await form.getByLabel('Password').fill('secret1');
    await form.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/#\/dashboard/);
    await expect(toastText(page)).toContainText('Account created');
  });

  test('an email that already has an account is refused', async ({ page }) => {
    await open(page, '/auth?tab=register');
    const form = page.locator('#panel-register');

    await form.getByLabel('Full name').fill('Jane Again');
    await form.getByLabel('Email address').fill('jane@example.com');
    await form.getByLabel('Password').fill('secret1');
    await form.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('alert')).toHaveText('That email already has an account. Sign in instead.');
  });

  test('an employer has to choose a company', async ({ page }) => {
    await open(page, '/auth?tab=register&role=employer');
    const form = page.locator('#panel-register');

    await form.getByLabel('Full name').fill('Ria Shah');
    await form.getByLabel('Email address').fill('ria@example.com');
    await form.getByLabel('Password').fill('secret1');
    await form.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('alert')).toHaveText('Choose the company you are hiring for.');
  });

  test('an employer at a new company gets a company page made for them', async ({ page }) => {
    await open(page, '/auth?tab=register');
    const form = page.locator('#panel-register');

    await form.getByRole('button', { name: /Hire someone/ }).click();
    await form.getByLabel('Full name').fill('Kabir Gaur');
    await form.getByLabel('Email address').fill('kabir@example.com');
    await form.getByLabel('Password').fill('secret1');
    await form.getByLabel('Your company').selectOption({ label: 'Somewhere else — I will name it' });
    await form.getByLabel('Company name').fill('Acme Labs');
    await form.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/#\/employer/);
    await expect(page.getByRole('heading', { level: 1, name: 'Acme Labs' })).toBeVisible();
  });

  test('a password shorter than 6 characters is stopped by the form', async ({ page }) => {
    await open(page, '/auth?tab=register');
    const form = page.locator('#panel-register');

    await form.getByLabel('Full name').fill('Short Pass');
    await form.getByLabel('Email address').fill('short@example.com');
    await form.getByLabel('Password').fill('abc');
    await form.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/#\/auth/); // still here
    const valid = await form.getByLabel('Password').evaluate((input) => input.checkValidity());
    expect(valid).toBe(false);
  });
});
