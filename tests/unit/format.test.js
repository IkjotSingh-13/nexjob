/**
 * Unit tests for src/lib/format.js: money, dates, lists, the pay scale and text.
 * Run with: npm run test:unit
 */

import '../setup.js';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  money,
  moneyFull,
  postedDate,
  relTime,
  dateShort,
  unique,
  uniqueSorted,
  domainFor,
  posOn,
  axisTicks,
  percentileOf,
  median,
  initials,
  plural,
  colourFor
} from '../../src/lib/format.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('money', () => {
  test('shows thousands as "k"', () => {
    assert.equal(money(140000), '$140k');
    assert.equal(money(1500), '$2k'); // rounded
  });

  test('shows small amounts in full', () => {
    assert.equal(money(999), '$999');
  });

  test('accepts numbers written as text', () => {
    assert.equal(money('90000'), '$90k');
  });

  test('shows $0 for anything that is not a number', () => {
    assert.equal(money('abc'), '$0');
    assert.equal(money(undefined), '$0');
  });

  test('moneyFull adds commas', () => {
    assert.equal(moneyFull(140000), '$140,000');
    assert.equal(moneyFull(null), '$0');
  });
});

describe('dates', () => {
  test('postedDate goes back postedHoursAgo hours from now', () => {
    const date = postedDate({ postedHoursAgo: 5 });
    const hoursAgo = (Date.now() - date) / HOUR;
    assert.ok(Math.abs(hoursAgo - 5) < 0.01);
  });

  test('relTime picks minutes, hours, days or months', () => {
    assert.equal(relTime(new Date(Date.now() - 30 * 60 * 1000)), '30 minutes ago');
    assert.equal(relTime(new Date(Date.now() - 3 * HOUR)), '3 hours ago');
    assert.equal(relTime(new Date(Date.now() - DAY)), 'yesterday');
    assert.equal(relTime(new Date(Date.now() - 60 * DAY)), '2 months ago');
  });

  test('dateShort writes day, short month and year', () => {
    assert.equal(dateShort(new Date(2026, 10, 19)), '19 Nov 2026');
  });
});

describe('lists', () => {
  test('unique keeps the first of each value, in order', () => {
    assert.deepEqual(unique(['b', 'a', 'b']), ['b', 'a']);
  });

  test('uniqueSorted also sorts A to Z', () => {
    assert.deepEqual(uniqueSorted(['b', 'a', 'b']), ['a', 'b']);
  });

  test('median of an odd and an even list, and of nothing', () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 3); // (2 + 3) / 2 = 2.5, rounded
    assert.equal(median([]), 0);
  });

  test('median does not change the list it is given', () => {
    const values = [3, 1, 2];
    median(values);
    assert.deepEqual(values, [3, 1, 2]);
  });

  test('percentileOf counts how many values are below', () => {
    assert.equal(percentileOf(250, [100, 200, 300, 400]), 50);
    assert.equal(percentileOf(50, [100, 200]), 0);
    assert.equal(percentileOf(100, []), 0);
  });
});

describe('pay scale', () => {
  test('domainFor rounds out to the nearest $20k', () => {
    const jobs = [
      { salaryMin: 137000, salaryMax: 200000 },
      { salaryMin: 150000, salaryMax: 305000 }
    ];
    assert.deepEqual(domainFor(jobs), { min: 120000, max: 320000 });
  });

  test('domainFor has a default for no jobs', () => {
    assert.deepEqual(domainFor([]), { min: 0, max: 100000 });
  });

  test('posOn gives a percentage, kept between 0 and 100', () => {
    const domain = { min: 100000, max: 200000 };
    assert.equal(posOn(150000, domain), 50);
    assert.equal(posOn(50000, domain), 0);
    assert.equal(posOn(250000, domain), 100);
  });

  test('posOn never divides by zero', () => {
    const result = posOn(5, { min: 10, max: 10 });
    assert.ok(Number.isFinite(result));
  });

  test('axisTicks are evenly spaced and include both ends', () => {
    assert.deepEqual(axisTicks({ min: 0, max: 100000 }), [0, 25000, 50000, 75000, 100000]);
    assert.deepEqual(axisTicks({ min: 0, max: 10 }, 3), [0, 5, 10]);
  });
});

describe('text', () => {
  test('initials takes the first letter of the first two words', () => {
    assert.equal(initials('Jane Okafor'), 'JO');
    assert.equal(initials('  mary   ann lee '), 'MA');
    assert.equal(initials('cher'), 'C');
  });

  test('initials shows ? for an empty name', () => {
    assert.equal(initials(''), '?');
    assert.equal(initials(), '?');
  });

  test('plural adds an s, or uses the word given', () => {
    assert.equal(plural(1, 'role'), '1 role');
    assert.equal(plural(3, 'role'), '3 roles');
    assert.equal(plural(0, 'role'), '0 roles');
    assert.equal(plural(2, 'company', 'companies'), '2 companies');
  });

  test('colourFor gives the same colour for the same text', () => {
    assert.equal(colourFor('Acme Labs'), colourFor('Acme Labs'));
  });

  test('colourFor always gives a colour in #RRGGBB form', () => {
    for (const name of ['', 'A', 'Acme Labs!', 'Ünïcødé Co', 'x'.repeat(500)]) {
      assert.match(colourFor(name), /^#[0-9A-F]{6}$/);
    }
  });
});
