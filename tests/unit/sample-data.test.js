/**
 * Checks the data the site runs on: db.json (the REST API) and public/data/*.json
 * (what GitHub Pages reads). A mistake here would break pages, not code, so
 * it is worth testing too.
 * Run with: npm run test:unit
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));

const db = read('db.json');
const jobsFile = read('public/data/jobs.json');
const companiesFile = read('public/data/companies.json');
const prep = read('public/data/prep.json');

const LEVELS = ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'];
const TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
const companyIds = db.companies.map((company) => company.id);

describe('db.json and public/data agree', () => {
  // GitHub Pages has no API and reads the files, so both must show the same board.
  test('the same jobs', () => {
    assert.deepEqual(db.jobs, jobsFile);
  });

  test('the same companies', () => {
    assert.deepEqual(db.companies, companiesFile);
  });
});

describe('jobs', () => {
  test('every id is a whole number, used once', () => {
    const ids = db.jobs.map((job) => job.id);
    assert.ok(ids.every(Number.isInteger));
    assert.equal(new Set(ids).size, ids.length);
  });

  for (const job of db.jobs) {
    test(`job ${job.id} (${job.title}) is complete and sensible`, () => {
      assert.ok(job.title.trim(), 'has a title');
      assert.ok(job.summary.trim(), 'has a summary');
      assert.ok(job.location.trim(), 'has a location');
      assert.ok(companyIds.includes(job.companyId), `company "${job.companyId}" exists`);
      assert.ok(LEVELS.includes(job.level), `level "${job.level}" is known`);
      assert.ok(TYPES.includes(job.type), `type "${job.type}" is known`);
      assert.equal(typeof job.remote, 'boolean');
      assert.ok(job.salaryMin > 0, 'floor above 0');
      assert.ok(job.salaryMax >= job.salaryMin, 'ceiling at or above the floor');
      assert.ok(job.postedHoursAgo >= 0, 'not posted in the future');
      assert.ok(Array.isArray(job.tags) && job.tags.length > 0, 'names some skills');
      assert.ok(Array.isArray(job.responsibilities) && Array.isArray(job.requirements));
    });
  }
});

describe('companies', () => {
  test('every id is used once', () => {
    assert.equal(new Set(companyIds).size, companyIds.length);
  });

  test('every company has a name, an initial and brand colours', () => {
    for (const company of db.companies) {
      assert.ok(company.name, company.id);
      assert.equal(company.initial, company.name.charAt(0).toUpperCase(), company.id);
      assert.match(company.brandBg, /^#[0-9A-Fa-f]{6}$/, company.id);
      assert.match(company.brandFg, /^#[0-9A-Fa-f]{6}$/, company.id);
    }
  });

  test('every company has at least one open role', () => {
    for (const id of companyIds) {
      assert.ok(db.jobs.some((job) => job.companyId === id), id);
    }
  });
});

describe('interview routes (prep.json)', () => {
  test('each route belongs to a company we list, once', () => {
    const ids = prep.map((entry) => entry.companyId);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(companyIds.includes(id), id);
  });

  test('every focus area has a topic and a weight above 0', () => {
    for (const entry of prep) {
      assert.ok(entry.focus.length > 0, entry.companyId);
      for (const area of entry.focus) {
        assert.ok(area.topic.trim(), entry.companyId);
        assert.ok(area.weight > 0, `${entry.companyId}: ${area.topic}`);
      }
    }
  });
});
