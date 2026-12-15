/**
 * Integration tests for the REST API: src/lib/api.js talking to a real json-server.
 *
 * The server keeps its data in memory (see tests/api-server.js), so db.json is
 * never changed. Stop `npm run api` before running these: they need port 3000.
 * Run with: npm run test:api
 */

import '../setup.js';
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApi } from '../api-server.js';
import { getJobs, getCompanies, createJob, updateJob, deleteJob } from '../../src/lib/api.js';

const NEW_JOB = {
  title: 'Platform Engineer',
  companyId: 'linear',
  companyName: 'Linear',
  discipline: 'Engineering',
  level: 'Senior',
  type: 'Contract',
  location: 'Berlin',
  remote: true,
  salaryMin: 150000,
  salaryMax: 190000,
  summary: 'Run the platform.',
  tags: ['Go', 'Kubernetes'],
  responsibilities: ['Own the CI'],
  requirements: ['Go'],
  featured: false,
  postedHoursAgo: 0,
  postedBy: 'u-alex'
};

let server;
before(async () => {
  server = await startApi();
});
after(() => {
  if (server) server.close();
});

describe('reading (GET)', () => {
  test('GET /jobs gives every job, with number ids', async () => {
    const jobs = await getJobs();
    assert.equal(jobs.length, 28);
    assert.ok(jobs.every((job) => typeof job.id === 'number'));
  });

  test('GET /companies gives every company', async () => {
    const companies = await getCompanies();
    assert.equal(companies.length, 12);
    assert.ok(companies.some((company) => company.id === 'linear'));
  });
});

describe('a job from start to finish (POST, PATCH, DELETE)', () => {
  let created;

  test('POST /jobs saves a new job and gives it the next number id', async () => {
    created = await createJob(NEW_JOB);

    assert.equal(created.id, 29);
    assert.equal(created.title, 'Platform Engineer');
    assert.equal((await getJobs()).length, 29);
  });

  test('PATCH /jobs/{id} changes only the fields sent', async () => {
    const updated = await updateJob(created.id, { status: 'closed' });

    assert.equal(updated.status, 'closed');
    assert.equal(updated.title, NEW_JOB.title); // everything else is kept
    assert.deepEqual(updated.tags, NEW_JOB.tags);
  });

  test('DELETE /jobs/{id} removes it', async () => {
    await deleteJob(created.id);

    const jobs = await getJobs();
    assert.equal(jobs.length, 28);
    assert.equal(jobs.some((job) => job.id === created.id), false);
  });

  test('deleting it again is an error (404), which the Promise rejects with', async () => {
    await assert.rejects(deleteJob(created.id), { message: `DELETE /jobs/${created.id} — HTTP 404` });
  });
});

describe('errors', () => {
  test('changing a job that does not exist is a 404', async () => {
    await assert.rejects(updateJob(9999, { status: 'closed' }), /HTTP 404/);
  });

  test('the browser is allowed to send PATCH from the dev server (CORS)', async () => {
    // Before a PATCH from another port, the browser first asks with OPTIONS.
    const response = await fetch('http://localhost:3000/jobs/1', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'content-type'
      }
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.match(response.headers.get('access-control-allow-methods'), /PATCH/);
  });
});

describe('when the API is not running', () => {
  test('every call rejects, so the page can catch it and show a message', async () => {
    await new Promise((resolve) => server.close(resolve));

    await assert.rejects(getJobs());
    await assert.rejects(createJob(NEW_JOB));

    server = await startApi(); // start it again, so after() has something to close
  });
});
