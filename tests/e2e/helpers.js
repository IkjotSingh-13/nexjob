/**
 * Shared bits for the browser tests.
 */

// The two demo accounts, as they look once signed in (no password).
export const JANE = {
  id: 'u-jane',
  name: 'Jane Okafor',
  email: 'jane@example.com',
  role: 'seeker',
  companyId: null,
  avatarBg: '#2B36C4',
  initials: 'JO'
};

export const ALEX = {
  id: 'u-alex',
  name: 'Alex Rivera',
  email: 'alex@example.com',
  role: 'employer',
  companyId: 'linear',
  avatarBg: '#17694A',
  initials: 'AR'
};

/**
 * Start the test already signed in, by putting the session into localStorage
 * before the first page loads. (Signing in through the form is tested in auth.spec.js.)
 */
export async function signInAs(page, user) {
  await page.addInitScript((session) => {
    if (sessionStorage.getItem('test:signed-in')) return; // only on the very first page load
    sessionStorage.setItem('test:signed-in', 'yes');
    localStorage.setItem('nexjob:v2:session', JSON.stringify(session));
  }, user);
}

// Open a page of the app: open(page, '/jobs?q=react')
export async function open(page, path) {
  await page.goto(`/#${path}`);
}

/**
 * Collect every error the page shows in the console, or throws.
 * Call it at the start of a test; check the list at the end.
 */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

// The small status message at the bottom of the screen ("Role saved").
export const toastText = (page) => page.locator('.toasts');
