/**
 * The REST API for the tests.
 *
 * It is json-server, like `npm run api`, but it keeps the data in memory:
 * it starts from a copy of db.json, and the tests can add and delete jobs
 * without changing the real db.json.
 *
 *   startApi()                 start it from a test file (returns the server)
 *   node tests/api-server.js   start it from the command line (Playwright does this)
 */

import fs from 'node:fs';
import jsonServer from 'json-server';

const PORT = 3000; // the address src/lib/api.js talks to

export const startApi = async () => {
  // If something already answers on port 3000 (probably `npm run api`), stop:
  // the tests would otherwise add and delete jobs in the real db.json.
  const portInUse = await fetch(`http://localhost:${PORT}/jobs`)
    .then(() => true)
    .catch(() => false);

  if (portInUse) {
    throw new Error('Port 3000 is in use. Stop `npm run api` before running the tests.');
  }

  // A fresh copy of the data each time.
  const data = JSON.parse(fs.readFileSync(new URL('../db.json', import.meta.url), 'utf8'));

  const app = jsonServer.create();
  app.use(jsonServer.defaults({ logger: false })); // CORS and the JSON body parser
  app.use(jsonServer.router(data)); // an object, not a file name: kept in memory only

  return new Promise((resolve) => {
    const server = app.listen(PORT, () => resolve(server));
  });
};

// Started from the command line: node tests/api-server.js
if (process.argv[1] && process.argv[1].endsWith('api-server.js')) {
  startApi()
    .then(() => console.log(`Test API running on http://localhost:${PORT} (data in memory)`))
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
