/**
 * Small helpers for money, dates, lists and the pay scale.
 * Nothing here uses React: values go in, values come out.
 */

/* ----------------------------------------------------------------- Money */

// 140000 -> "$140k" (short, so it fits on a card)
export const money = (n) => {
  const value = Number(n) || 0;
  if (value >= 1000) return `$${Math.round(value / 1000)}k`;
  return `$${value}`;
};

// 140000 -> "$140,000"
export const moneyFull = (n) => {
  const dollars = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  });
  return dollars.format(Number(n) || 0);
};

/* ------------------------------------------------------------------ Time */

const HOUR = 60 * 60 * 1000;

// Each listing stores "posted N hours ago", so the demo never looks stale.
export const postedDate = (job) => {
  return new Date(Date.now() - (Number(job.postedHoursAgo) || 0) * HOUR);
};

const RELATIVE = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const MINUTES_IN_HOUR = 60;
const MINUTES_IN_DAY = 24 * 60;
const MINUTES_IN_MONTH = 30 * 24 * 60;

// "3 hours ago", "yesterday", "2 months ago"
export const relTime = (date) => {
  const minutes = Math.round((new Date(date) - Date.now()) / 60000); // negative = in the past
  const size = Math.abs(minutes);

  if (size < MINUTES_IN_HOUR) return RELATIVE.format(minutes, 'minute');
  if (size < MINUTES_IN_DAY) return RELATIVE.format(Math.round(minutes / MINUTES_IN_HOUR), 'hour');
  if (size < MINUTES_IN_MONTH) return RELATIVE.format(Math.round(minutes / MINUTES_IN_DAY), 'day');
  return RELATIVE.format(Math.round(minutes / MINUTES_IN_MONTH), 'month');
};

// "19 Nov 2026"
export const dateShort = (date) => {
  const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return format.format(new Date(date));
};

/* ----------------------------------------------------------------- Lists */

export const smallest = (numbers) => Math.min(...numbers);

export const biggest = (numbers) => Math.max(...numbers);

// ['b', 'a', 'b'] -> ['b', 'a']  (each value once, in the order first seen)
export const unique = (values) => [...new Set(values)];

// ['b', 'a', 'b'] -> ['a', 'b']
export const uniqueSorted = (values) => unique(values).sort();

/* ----------------------------------------------------------------- Scale */

// The lowest and highest pay on the board, rounded out to the nearest $20k.
export const domainFor = (jobs) => {
  if (jobs.length === 0) return { min: 0, max: 100000 };

  const step = 20000;
  const low = smallest(jobs.map((job) => job.salaryMin));
  const high = biggest(jobs.map((job) => job.salaryMax));

  return {
    min: Math.floor(low / step) * step, // 137k -> 120k
    max: Math.ceil(high / step) * step // 305k -> 320k
  };
};

// Where a value sits on the scale, as a percentage from 0 to 100.
export const posOn = (value, domain) => {
  const width = domain.max - domain.min || 1; // never divide by 0
  const percent = ((value - domain.min) / width) * 100;
  return Math.min(100, Math.max(0, percent));
};

// Evenly spaced labels under a scale, both ends included.
export const axisTicks = (domain, count = 5) => {
  const ticks = [];
  for (let i = 0; i < count; i += 1) {
    ticks.push(domain.min + ((domain.max - domain.min) * i) / (count - 1));
  }
  return ticks;
};

// What percentage of `values` are below `value`.
export const percentileOf = (value, values) => {
  if (values.length === 0) return 0;
  const below = values.filter((v) => v < value).length;
  return Math.round((below / values.length) * 100);
};

// The middle value (for an even count, the average of the two middle ones).
export const median = (values) => {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/* ------------------------------------------------------------------ Text */

// "Jane Okafor" -> "JO"
export const initials = (name = '') => {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase());
  return letters.join('') || '?';
};

// plural(1, 'role') -> "1 role"; plural(3, 'role') -> "3 roles"
export const plural = (n, one, many = `${one}s`) => {
  if (n === 1) return `${n} ${one}`;
  return `${n} ${many}`;
};

const PALETTE = ['#2B36C4', '#17694A', '#8A5A00', '#7A2E6B', '#1F5C7A', '#A22525'];

// The same text always gets the same colour out of the palette:
// add up the letter codes, and use the remainder to pick a colour.
export const colourFor = (text = '') => {
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    total += text.charCodeAt(i);
  }
  return PALETTE[total % PALETTE.length];
};
