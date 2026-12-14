/**
 * The job board data.
 *
 * Loads the jobs and companies (from MySQL when the backend is running, from
 * public/data/*.json otherwise), plus the interview routes from prep.json.
 * Also has the filtering, sorting and scoring helpers.
 *
 * Nothing in this file knows about React.
 */

import { domainFor, postedDate, smallest, biggest, unique, uniqueSorted, median } from './format.js';
import { getCustomCompanies } from './store.js';
import { getJobs, getCompanies, hasBackend } from './api.js';

/* ---------------------------------------------------------------- Loading */

// fetch() already returns a Promise; .then gets the answer.
const fetchJson = (file) => {
  return fetch(`./data/${file}`).then((response) => {
    if (!response.ok) throw new Error(`${file} — HTTP ${response.status}`);
    return response.json();
  });
};

// [jobs, companies] from the JSON files in public/data.
const fromFiles = () => Promise.all([fetchJson('jobs.json'), fetchJson('companies.json')]);

// [jobs, companies] from the backend. If it is not running, use the files.
const fromBackend = () => {
  return Promise.all([getJobs(), getCompanies()]).catch((error) => {
    console.warn('The backend is not running, so the JSON files are used instead.', error);
    return fromFiles();
  });
};

const loadJobsAndCompanies = () => (hasBackend ? fromBackend() : fromFiles());

// Used when a job points at a company we do not have.
const unknownCompany = (job) => ({
  id: job.companyId,
  name: job.companyName || 'Unknown',
  initial: (job.companyName || '?').charAt(0).toUpperCase(),
  brandBg: '#2B36C4',
  brandFg: '#FFFFFF',
  industry: '—'
});

// A job as the pages use it: with its company, its midpoint and its posting date.
const prepareJob = (job, companies) => {
  const company = companies.find((c) => c.id === job.companyId) || unknownCompany(job);

  return {
    ...job,
    company,
    companyName: company.name,
    salaryMid: Math.round((job.salaryMin + job.salaryMax) / 2),
    postedAt: postedDate(job)
  };
};

/** @returns {Promise<{jobs, companies, prep, domain}>} */
export const loadData = () => {
  return Promise.all([loadJobsAndCompanies(), fetchJson('prep.json')]).then(([jobsAndCompanies, prep]) => {
    const [savedJobs, savedCompanies] = jobsAndCompanies;

    // Companies created by employers at sign-up are kept in this browser.
    const companies = [...savedCompanies, ...getCustomCompanies()];

    // Roles posted through the site go at the top of the board, newest first.
    const posted = savedJobs.filter((job) => job.postedBy).reverse();
    const samples = savedJobs.filter((job) => !job.postedBy);
    const jobs = [...posted, ...samples].map((job) => prepareJob(job, companies));

    return { jobs, companies, prep, domain: domainFor(jobs) };
  });
};

/* ---------------------------------------------------------------- Lookups */

// Ids are compared as numbers, so "3" and 3 both match.
export const jobById = (jobs, id) => jobs.find((job) => Number(job.id) === Number(id));

export const companyById = (companies, id) => companies.find((company) => company.id === id);

export const prepFor = (prep, companyId) => prep.find((entry) => entry.companyId === companyId);

export const jobsAtCompany = (jobs, companyId) => jobs.filter((job) => job.companyId === companyId);

export const LEVELS = ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'];

// Lowest floor and highest ceiling across some jobs.
export const payRange = (jobs) => {
  if (jobs.length === 0) return { min: 0, max: 0 };
  return {
    min: smallest(jobs.map((job) => job.salaryMin)),
    max: biggest(jobs.map((job) => job.salaryMax))
  };
};

// The values the filters offer, taken from the jobs themselves.
export const facets = (jobs) => {
  return {
    disciplines: uniqueSorted(jobs.map((job) => job.discipline)),
    types: uniqueSorted(jobs.map((job) => job.type)),
    levels: LEVELS.filter((level) => jobs.some((job) => job.level === level))
  };
};

// How many hours ago a job was posted. 0 when the job does not say.
const hoursOld = (job) => job.postedHoursAgo ?? 0;

/* -------------------------------------------------------------- Filtering */

export const EMPTY_CRITERIA = {
  q: '',
  where: '',
  remote: false,
  savedOnly: false,
  disciplines: [],
  levels: [],
  types: [],
  payMin: null,
  payMax: null,
  within: null, // hours
  companyId: ''
};

// True when one job passes every filter that is switched on.
const passesFilters = (job, c, q, where, savedIds) => {
  // Search words: the title, company, summary, discipline and tags.
  if (q) {
    const text = [job.title, job.companyName, job.summary, job.discipline, ...(job.tags || [])]
      .join(' ')
      .toLowerCase();
    if (!text.includes(q)) return false;
  }

  // Location. Typing "remote" also matches every remote role.
  if (where) {
    const placeMatches = job.location.toLowerCase().includes(where);
    const remoteMatches = where.includes('remote') && job.remote;
    if (!placeMatches && !remoteMatches) return false;
  }

  if (c.remote && !job.remote) return false;
  if (c.companyId && job.companyId !== c.companyId) return false;

  // Ticked boxes: an empty list means "any".
  if (c.disciplines.length > 0 && !c.disciplines.includes(job.discipline)) return false;
  if (c.levels.length > 0 && !c.levels.includes(job.level)) return false;
  if (c.types.length > 0 && !c.types.includes(job.type)) return false;

  // Pay: a band matches when it overlaps the chosen range at all.
  if (c.payMin && job.salaryMax < c.payMin) return false;
  if (c.payMax && job.salaryMin > c.payMax) return false;

  if (c.within && hoursOld(job) > c.within) return false;
  if (c.savedOnly && !savedIds.includes(Number(job.id))) return false;

  return true;
};

/** @param {number[]} savedIds needed when criteria.savedOnly is on */
export const filterJobs = (jobs, criteria, savedIds = []) => {
  const c = { ...EMPTY_CRITERIA, ...criteria }; // missing filters count as "off"
  const q = c.q.trim().toLowerCase();
  const where = c.where.trim().toLowerCase();

  return jobs.filter((job) => passesFilters(job, c, q, where, savedIds));
};

/* ---------------------------------------------------------------- Sorting */

export const SORTS = [
  { id: 'relevance', label: 'Most relevant' },
  { id: 'newest', label: 'Newest first' },
  { id: 'pay-desc', label: 'Pay, high to low' },
  { id: 'pay-asc', label: 'Pay, low to high' }
];

/* A sort function compares two jobs a and b:
   negative -> a first, positive -> b first, 0 -> keep the order. */
const SORT_FUNCTIONS = {
  newest: (a, b) => hoursOld(a) - hoursOld(b),
  'pay-desc': (a, b) => b.salaryMax - a.salaryMax,
  'pay-asc': (a, b) => a.salaryMin - b.salaryMin,
  // Most relevant: featured roles first, then the newest.
  relevance: (a, b) => (b.featured === true) - (a.featured === true) || hoursOld(a) - hoursOld(b)
};

export const sortJobs = (jobs, sort = 'relevance') => {
  const compare = SORT_FUNCTIONS[sort] || SORT_FUNCTIONS.relevance;
  return [...jobs].sort(compare); // a copy, so the original is not changed
};

/* -------------------------------------------------------- Recommendations */

// Score a job against a profile, 0–100, with the reasons shown to the user.
export const scoreJob = (job, profile) => {
  const reasons = [];
  let score = 0;

  // Skills: 15 points each, at most 45.
  const text = [job.title, job.summary, ...(job.tags || [])].join(' ').toLowerCase();
  const hits = profile.skills.filter((skill) => text.includes(skill.toLowerCase()));

  if (hits.length > 0) {
    score += Math.min(45, hits.length * 15);
    reasons.push(`${hits.length} of your skills match`);
  }

  if (job.discipline === profile.discipline) {
    score += 25;
    reasons.push(`${job.discipline} role`);
  }

  // Level: the same level scores, one away scores a little, more counts against.
  const want = LEVELS.indexOf(profile.level);
  const have = LEVELS.indexOf(job.level);

  if (want > -1 && have > -1) {
    const gap = Math.abs(want - have);

    if (gap === 0) {
      score += 20;
      reasons.push(`${job.level} level`);
    } else if (gap === 1) {
      score += 8;
      reasons.push('One level away');
    } else {
      score -= 20;
      reasons.push(have < want ? 'Below your level' : 'Above your level');
    }
  }

  if (profile.openTo.includes('Remote') && job.remote) {
    score += 10;
    reasons.push('Remote');
  }

  // A real place only ("Remote" already scored above).
  const place = profile.location.trim().toLowerCase();
  if (place && !place.startsWith('remote') && job.location.toLowerCase().includes(place)) {
    score += 10;
    reasons.push('In your location');
  }

  return { score: Math.min(100, score), reasons };
};

// The best-scoring jobs for a profile, highest first. At most `limit` of them.
export const recommend = (jobs, profile, limit) => {
  return jobs
    .map((job) => ({ job, ...scoreJob(job, profile) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

// Does any skill share a word (4+ letters) with this topic?
// "React" matches "React and state management".
const skillsMatchTopic = (skills, topic) => {
  const words = topic.toLowerCase().split(/[^a-z+#]+/).filter((word) => word.length > 3);

  return skills.some((skill) => words.some((word) => skill.includes(word) || word.includes(skill)));
};

// Which of a company's focus areas a profile's skills touch, and the score.
export const readinessFor = (entry, profile) => {
  const skills = profile.skills.map((skill) => skill.toLowerCase());

  const covered = entry.focus.filter((area) => skillsMatchTopic(skills, area.topic));
  const gaps = entry.focus.filter((area) => !covered.includes(area));

  const total = entry.focus.reduce((sum, area) => sum + area.weight, 0) || 1;
  const earned = covered.reduce((sum, area) => sum + area.weight, 0);

  return { score: Math.round((earned / total) * 100), covered, gaps };
};

/* ------------------------------------------------------------ Grouped pay */

// One row per group (discipline, level, company ...): { label, count, min, max, mid }.
export const groupPayRows = (jobs, groupOf, sort = 'pay') => {
  const names = unique(jobs.map(groupOf));

  const rows = names.map((name) => {
    const group = jobs.filter((job) => groupOf(job) === name);
    const range = payRange(group);

    return {
      label: name,
      count: group.length,
      min: range.min,
      max: range.max,
      mid: median(group.map((job) => job.salaryMid))
    };
  });

  if (sort === 'level') return rows.sort((a, b) => LEVELS.indexOf(a.label) - LEVELS.indexOf(b.label));
  return rows.sort((a, b) => b.mid - a.mid); // highest middle pay first
};
