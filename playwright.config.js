/**
 * Settings for the browser tests in tests/e2e (run with: npm run test:e2e).
 *
 * Playwright starts the test REST API (data in memory), the Vite dev server,
 * and the built site (for the performance tests), then drives the Chrome that
 * is installed on this computer.
 * Stop `npm run api` and `npm run dev` first if they are running.
 */

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1, // one test at a time: they share one REST API
  reporter: 'list',

  use: {
    baseURL: 'http://localhost:5180/',
    channel: 'chrome', // the installed Chrome, so nothing extra is downloaded
    reducedMotion: 'reduce', // skips the loading animation on the home page
    trace: 'retain-on-failure' // a step-by-step record of any test that fails
  },

  webServer: [
    {
      command: 'node tests/api-server.js',
      url: 'http://localhost:3000/jobs',
      reuseExistingServer: false // never use `npm run api`: the tests change data
    },
    {
      command: 'npx vite --port 5180 --strictPort',
      url: 'http://localhost:5180/',
      reuseExistingServer: false
    },
    {
      // The site as it is published: built into dist-test, then served.
      command: 'npx vite build --outDir dist-test --emptyOutDir && npx vite preview --outDir dist-test --port 5181 --strictPort',
      url: 'http://localhost:5181/',
      reuseExistingServer: false
    }
  ]
});
