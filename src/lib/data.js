/**
 * The job board data.
 *
 * Loads the jobs and companies (from the REST API when it is running, from
 * public/data/*.json otherwise), plus the interview routes from prep.json.
 * Also has the filtering, sorting and scoring helpers.
 *
 * Nothing in this file knows about React.
 */

import { domainFor, postedDate, smallest, biggest, unique, uniqueSorted, median } from './format.js';
import { getCustomCompanies } from './store.js';
import { getJobs, getCompanies, hasApi } from './api.js';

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

// [jobs, companies] from the REST API. If it is not running, use the files.
const fromApi = () => {
  return Promise.all([getJobs(), getCompanies()]).catch((error) => {
    console.warn('The REST API is not running (npm run api), so the JSON files are used instead.', error);
    return fromFiles();
  });
};

const loadJobsAndCompanies = () => (hasApi ? fromApi() : fromFiles());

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
// q and where are the search words, already lower case.
const passesFilters = (job, filters, q, where, savedIds) => {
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

  if (filters.remote && !job.remote) return false;
  if (filters.companyId && job.companyId !== filters.companyId) return false;

  // Ticked boxes: an empty list means "any".
  if (filters.disciplines.length > 0 && !filters.disciplines.includes(job.discipline)) return false;
  if (filters.levels.length > 0 && !filters.levels.includes(job.level)) return false;
  if (filters.types.length > 0 && !filters.types.includes(job.type)) return false;

  // Pay: a band matches when it overlaps the chosen range at all.
  if (filters.payMin && job.salaryMax < filters.payMin) return false;
  if (filters.payMax && job.salaryMin > filters.payMax) return false;

  if (filters.within && hoursOld(job) > filters.within) return false;
  if (filters.savedOnly && !savedIds.includes(Number(job.id))) return false;

  return true;
};

/** @param {number[]} savedIds needed when criteria.savedOnly is on */
export const filterJobs = (jobs, criteria, savedIds = []) => {
  const filters = { ...EMPTY_CRITERIA, ...criteria }; // missing filters count as "off"
  const q = filters.q.trim().toLowerCase();
  const where = filters.where.trim().toLowerCase();

  return jobs.filter((job) => passesFilters(job, filters, q, where, savedIds));
};

/* ---------------------------------------------------------------- Sorting */

export const SORTS = [
  { id: 'relevance', label: 'Most relevant' },
  { id: 'newest', label: 'Newest first' },
  { id: 'pay-desc', label: 'Pay, high to low' },
  { id: 'pay-asc', label: 'Pay, low to high' }
];

// Most relevant: featured roles first, then the newest.
const byRelevance = (a, b) => {
  const aFeatured = a.featured === true;
  const bFeatured = b.featured === true;

  if (aFeatured && !bFeatured) return -1; // a first
  if (bFeatured && !aFeatured) return 1; // b first
  return hoursOld(a) - hoursOld(b); // both or neither featured: the newest first
};

/* A sort function compares two jobs a and b:
   negative -> a first, positive -> b first, 0 -> keep the order. */
const SORT_FUNCTIONS = {
  newest: (a, b) => hoursOld(a) - hoursOld(b),
  'pay-desc': (a, b) => b.salaryMax - a.salaryMax,
  'pay-asc': (a, b) => a.salaryMin - b.salaryMin,
  relevance: byRelevance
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

// The words of a text: "Go or C++ fluency" -> ["go", "or", "c++", "fluency"].
// Anything that is not a letter, + or # separates two words ("C++" and "C#" stay whole).
const wordsOf = (text) => text.toLowerCase().split(/[^a-z+#]+/).filter((word) => word !== '');

// Does any skill match a word of this topic?
// - A whole word always counts: "Go" matches "Go or C++ fluency".
// - A long word (4+ letters) may also sit inside the skill: "Postgres" matches "PostgreSQL".
// - A skill never matches inside a longer word, so "Go" does not match "Algorithms".
const skillsMatchTopic = (skills, topic) => {
  const topicWords = wordsOf(topic);

  for (const skill of skills) {
    const skillWords = wordsOf(skill);
    for (const word of topicWords) {
      if (skillWords.includes(word)) return true;
      if (word.length > 3 && skill.includes(word)) return true;
    }
  }
  return false;
};

// Which of a company's focus areas a profile's skills touch, and the score.
export const readinessFor = (entry, profile) => {
  const skills = profile.skills.map((skill) => skill.toLowerCase());

  const covered = entry.focus.filter((area) => skillsMatchTopic(skills, area.topic));
  const gaps = entry.focus.filter((area) => !covered.includes(area));

  // Add up the weights: of every focus area, and of the ones covered.
  let total = 0;
  let earned = 0;
  for (const area of entry.focus) {
    total += area.weight;
    if (covered.includes(area)) earned += area.weight;
  }
  if (total === 0) total = 1; // never divide by 0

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
