/**
 * Unit tests for src/lib/data.js: loading, filtering, sorting and scoring jobs.
 * Run with: npm run test:unit
 */

import '../setup.js';
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  loadData,
  jobById,
  facets,
  payRange,
  filterJobs,
  sortJobs,
  scoreJob,
  recommend,
  readinessFor,
  groupPayRows
} from '../../src/lib/data.js';

// Three small jobs, so every expected answer can be worked out by hand.
const JOBS = [
  {
    id: 1,
    title: 'Frontend Engineer',
    companyId: 'acme',
    companyName: 'Acme',
    summary: 'Build the web app',
    discipline: 'Engineering',
    level: 'Senior',
    type: 'Full-time',
    location: 'London, UK',
    remote: true,
    featured: false,
    salaryMin: 100000,
    salaryMax: 140000,
    salaryMid: 120000,
    postedHoursAgo: 5,
    tags: ['React', 'TypeScript']
  },
  {
    id: 2,
    title: 'Product Designer',
    companyId: 'bolt',
    companyName: 'Bolt',
    summary: 'Design the app',
    discipline: 'Design',
    level: 'Mid',
    type: 'Contract',
    location: 'Berlin',
    remote: false,
    featured: true,
    salaryMin: 80000,
    salaryMax: 110000,
    salaryMid: 95000,
    postedHoursAgo: 50,
    tags: ['Figma']
  },
  {
    id: 3,
    title: 'Backend Engineer',
    companyId: 'acme',
    companyName: 'Acme',
    summary: 'APIs and data',
    discipline: 'Engineering',
    level: 'Junior',
    type: 'Full-time',
    location: 'Remote',
    remote: true,
    featured: false,
    salaryMin: 60000,
    salaryMax: 90000,
    salaryMid: 75000,
    postedHoursAgo: 1,
    tags: ['Go', 'SQL']
  }
];

// The ids of some jobs, to compare results easily: [job1, job3] -> [1, 3].
const ids = (jobs) => jobs.map((job) => job.id);

describe('filterJobs', () => {
  test('no filters: every job', () => {
    assert.deepEqual(ids(filterJobs(JOBS, {})), [1, 2, 3]);
  });

  test('search words match the title, summary, discipline and tags, in any case', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { q: 'react' })), [1]); // a tag
    assert.deepEqual(ids(filterJobs(JOBS, { q: '  DESIGN ' })), [2]); // summary and discipline
    assert.deepEqual(ids(filterJobs(JOBS, { q: 'acme' })), [1, 3]); // company
    assert.deepEqual(ids(filterJobs(JOBS, { q: 'nothing like this' })), []);
  });

  test('location matches part of the place', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { where: 'london' })), [1]);
  });

  test('typing "remote" as the location matches every remote role', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { where: 'Remote' })), [1, 3]);
  });

  test('the remote box, and one company', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { remote: true })), [1, 3]);
    assert.deepEqual(ids(filterJobs(JOBS, { companyId: 'bolt' })), [2]);
  });

  test('ticked disciplines, levels and contract types', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { disciplines: ['Design'] })), [2]);
    assert.deepEqual(ids(filterJobs(JOBS, { levels: ['Junior', 'Senior'] })), [1, 3]);
    assert.deepEqual(ids(filterJobs(JOBS, { types: ['Contract'] })), [2]);
  });

  test('pay: a band matches when it overlaps the chosen range', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { payMin: 120000 })), [1]); // tops out at or above 120k
    assert.deepEqual(ids(filterJobs(JOBS, { payMax: 85000 })), [2, 3]); // starts at or below 85k
    assert.deepEqual(ids(filterJobs(JOBS, { payMin: 85000, payMax: 95000 })), [2, 3]); // job 1 starts at 100k
  });

  test('posted within some hours', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { within: 24 })), [1, 3]);
  });

  test('saved roles only (ids may be numbers or text)', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { savedOnly: true }, [2])), [2]);
    assert.deepEqual(ids(filterJobs([{ ...JOBS[0], id: '1' }], { savedOnly: true }, [1])), ['1']);
  });

  test('several filters together must all pass', () => {
    assert.deepEqual(ids(filterJobs(JOBS, { remote: true, disciplines: ['Engineering'], within: 2 })), [3]);
  });
});

describe('sortJobs', () => {
  test('most relevant: featured first, then the newest', () => {
    assert.deepEqual(ids(sortJobs(JOBS, 'relevance')), [2, 3, 1]);
  });

  test('newest first', () => {
    assert.deepEqual(ids(sortJobs(JOBS, 'newest')), [3, 1, 2]);
  });

  test('pay high to low (by ceiling) and low to high (by floor)', () => {
    assert.deepEqual(ids(sortJobs(JOBS, 'pay-desc')), [1, 2, 3]);
    assert.deepEqual(ids(sortJobs(JOBS, 'pay-asc')), [3, 2, 1]);
  });

  test('an unknown sort falls back to most relevant', () => {
    assert.deepEqual(ids(sortJobs(JOBS, 'made-up')), [2, 3, 1]);
  });

  test('returns a sorted copy and leaves the original list alone', () => {
    const list = [...JOBS];
    sortJobs(list, 'newest');
    assert.deepEqual(ids(list), [1, 2, 3]);
  });
});

describe('lookups', () => {
  test('jobById compares ids as numbers', () => {
    assert.equal(jobById(JOBS, '2').title, 'Product Designer');
    assert.equal(jobById(JOBS, 99), undefined);
  });

  test('facets lists the values the filters offer', () => {
    assert.deepEqual(facets(JOBS), {
      disciplines: ['Design', 'Engineering'],
      types: ['Contract', 'Full-time'],
      levels: ['Junior', 'Mid', 'Senior'] // in level order, not A to Z
    });
  });

  test('payRange is the lowest floor and highest ceiling', () => {
    assert.deepEqual(payRange(JOBS), { min: 60000, max: 140000 });
    assert.deepEqual(payRange([]), { min: 0, max: 0 });
  });

  test('groupPayRows makes one row per group, highest middle pay first', () => {
    const rows = groupPayRows(JOBS, (job) => job.discipline);
    assert.deepEqual(rows, [
      { label: 'Engineering', count: 2, min: 60000, max: 140000, mid: 97500 },
      { label: 'Design', count: 1, min: 80000, max: 110000, mid: 95000 }
    ]);
  });

  test('groupPayRows can sort by level instead', () => {
    const rows = groupPayRows(JOBS, (job) => job.level, 'level');
    assert.deepEqual(rows.map((row) => row.label), ['Junior', 'Mid', 'Senior']);
  });
});

describe('scoreJob and recommend', () => {
  const PROFILE = {
    skills: ['React', 'TypeScript'],
    discipline: 'Engineering',
    level: 'Senior',
    openTo: ['Remote'],
    location: ''
  };

  test('adds points for skills, discipline, level and remote', () => {
    const result = scoreJob(JOBS[0], PROFILE);
    assert.equal(result.score, 30 + 25 + 20 + 10);
    assert.deepEqual(result.reasons, ['2 of your skills match', 'Engineering role', 'Senior level', 'Remote']);
  });

  test('a level two or more away counts against', () => {
    const result = scoreJob(JOBS[2], PROFILE); // Junior, but the profile is Senior
    assert.equal(result.score, 25 - 20 + 10);
    assert.ok(result.reasons.includes('Below your level'));
  });

  test('the score never goes above 100', () => {
    const keen = { ...PROFILE, skills: ['React', 'TypeScript', 'Frontend'], location: 'London' };
    assert.equal(scoreJob(JOBS[0], keen).score, 100);
  });

  test('recommend keeps the best matches, highest first, up to the limit', () => {
    const results = recommend(JOBS, PROFILE, 2);
    assert.deepEqual(results.map((r) => r.job.id), [1, 3]);
    assert.ok(results[0].score >= results[1].score);
  });

  test('recommend leaves out jobs that score 0 or less', () => {
    // Jobs 1 and 3 are two or more levels below Principal and not in Design: they score -20.
    const designer = { skills: [], discipline: 'Design', level: 'Principal', openTo: [], location: '' };
    assert.deepEqual(recommend(JOBS, designer, 10).map((r) => r.job.id), [2]);
  });
});

describe('readinessFor', () => {
  const ENTRY = {
    focus: [
      { topic: 'React and state management', weight: 3 },
      { topic: 'System design', weight: 1 }
    ]
  };

  test('covers a focus area when a skill shares a word with it', () => {
    const result = readinessFor(ENTRY, { skills: ['React'] });
    assert.equal(result.score, 75); // 3 of 4 weight
    assert.deepEqual(result.covered.map((a) => a.topic), ['React and state management']);
    assert.deepEqual(result.gaps.map((a) => a.topic), ['System design']);
  });

  test('no skills: score 0, everything is a gap', () => {
    const result = readinessFor(ENTRY, { skills: [] });
    assert.equal(result.score, 0);
    assert.equal(result.gaps.length, 2);
  });

  test('no focus areas: score 0, not a division by zero', () => {
    assert.equal(readinessFor({ focus: [] }, { skills: ['React'] }).score, 0);
  });

  test('a short skill does not match inside a longer word', () => {
    const entry = { focus: [{ topic: 'Algorithms and data structures', weight: 1 }] };
    assert.equal(readinessFor(entry, { skills: ['Go'] }).score, 0);
  });

  test('C++ and C# skills match a topic that names them', () => {
    assert.equal(readinessFor({ focus: [{ topic: 'Go or C++ fluency', weight: 1 }] }, { skills: ['C++'] }).score, 100);
    assert.equal(readinessFor({ focus: [{ topic: 'C# and .NET', weight: 1 }] }, { skills: ['C#'] }).score, 100);
  });

  test('a long topic word still matches inside a skill', () => {
    const entry = { focus: [{ topic: 'Postgres depth', weight: 1 }] };
    assert.equal(readinessFor(entry, { skills: ['PostgreSQL'] }).score, 100);
  });
});

describe('loadData', () => {
  // A file in the project folder: "db.json", "public/data/jobs.json" ...
  const projectFile = (file) => new URL(`../../${file}`, import.meta.url);
  const read = (file) => JSON.parse(fs.readFileSync(projectFile(file), 'utf8'));
  const db = read('db.json');

  // A stand-in for fetch(): answers from db.json (the API) and public/data (the files).
  const fakeFetch = (apiIsRunning) => async (url) => {
    if (url.startsWith('http://localhost:3000/')) {
      if (!apiIsRunning) throw new TypeError('fetch failed'); // what fetch does when nothing listens
      const collection = url.split('/').pop(); // "jobs" or "companies"
      return { ok: true, json: async () => db[collection] };
    }

    const file = url.replace('./data/', 'public/data/');
    if (!fs.existsSync(projectFile(file))) return { ok: false, status: 404 };
    return { ok: true, json: async () => read(file) };
  };

  beforeEach(() => localStorage.clear());

  test('loads the jobs and companies from the REST API', async () => {
    globalThis.fetch = fakeFetch(true);
    const data = await loadData();

    assert.equal(data.jobs.length, db.jobs.length);
    assert.equal(data.companies.length, db.companies.length);
    assert.ok(data.prep.length > 0);
  });

  test('gives every job its company, middle pay and posting date', async () => {
    globalThis.fetch = fakeFetch(true);
    const { jobs } = await loadData();

    for (const job of jobs) {
      assert.equal(job.company.id, job.companyId);
      assert.equal(job.companyName, job.company.name);
      assert.equal(job.salaryMid, Math.round((job.salaryMin + job.salaryMax) / 2));
      assert.ok(job.postedAt instanceof Date);
    }
  });

  test('uses the JSON files when the REST API is not running', async (t) => {
    t.mock.method(console, 'warn', () => {}); // loadData warns about it; keep the test output clean
    globalThis.fetch = fakeFetch(false);

    const data = await loadData();
    assert.equal(data.jobs.length, read('public/data/jobs.json').length);
    assert.equal(console.warn.mock.callCount(), 1);
  });

  test('adds the companies employers created at sign-up', async () => {
    localStorage.setItem('nexjob:v2:companies', JSON.stringify([{ id: 'new-co', name: 'New Co' }]));
    globalThis.fetch = fakeFetch(true);

    const { companies } = await loadData();
    assert.equal(companies.at(-1).name, 'New Co');
  });

  test('fails (the Promise rejects) when a file is missing', async () => {
    globalThis.fetch = async (url) => {
      if (url.includes('prep.json')) return { ok: false, status: 404 };
      return fakeFetch(true)(url);
    };

    await assert.rejects(loadData(), /prep\.json — HTTP 404/);
  });
});
