/**
 * Talks to the REST API.
 *
 * The API is json-server: it reads and saves db.json in the project folder.
 * Start it with `npm run api` (it runs on http://localhost:3000).
 *
 *   GET    /jobs         all jobs           -> getJobs()
 *   GET    /companies    all companies      -> getCompanies()
 *   POST   /jobs         add a job          -> createJob(job)
 *   PATCH  /jobs/{id}    change some fields -> updateJob(id, changes)
 *   DELETE /jobs/{id}    remove a job       -> deleteJob(id)
 *
 * Every function is async, so it returns a Promise. Get the answer with
 * await (inside an async function) or with .then, and the error with
 * try/catch or .catch (API not running, job not found ...).
 */

const API_URL = 'http://localhost:3000';

/* The API runs on your own computer. On GitHub Pages there is none, so
   there the site reads the JSON files in public/data instead. */
export const hasApi = ['localhost', '127.0.0.1'].includes(window.location.hostname);

// One request to the API. await waits for the answer before going to the next line.
const request = async (path, method = 'GET', body) => {
  if (!hasApi) throw new Error('The REST API only runs on your own computer.');

  const response = await fetch(API_URL + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });

  if (!response.ok) throw new Error(`${method} ${path} — HTTP ${response.status}`);
  return response.json();
};

export const getJobs = () => request('/jobs');

export const getCompanies = () => request('/companies');

export const createJob = (job) => request('/jobs', 'POST', job);

// PATCH sends only what changed, e.g. updateJob(5, { status: 'closed' }).
export const updateJob = (id, changes) => request(`/jobs/${id}`, 'PATCH', changes);

export const deleteJob = (id) => request(`/jobs/${id}`, 'DELETE');
