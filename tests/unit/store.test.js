/**
 * Unit tests for src/lib/store.js: everything the app keeps in localStorage.
 * Run with: npm run test:unit
 */

import '../setup.js';
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../../src/lib/store.js';

// Every test starts with empty storage.
beforeEach(() => localStorage.clear());

describe('saved roles', () => {
  test('nothing is saved at first', () => {
    assert.deepEqual(store.getSaved(), []);
    assert.equal(store.isSaved(3), false);
  });

  test('toggleSaved saves, then unsaves', () => {
    assert.equal(store.toggleSaved(3), true);
    assert.equal(store.isSaved(3), true);

    assert.equal(store.toggleSaved(3), false);
    assert.equal(store.isSaved(3), false);
  });

  test('ids are kept as numbers, newest first', () => {
    store.toggleSaved('3'); // the address bar gives text
    store.toggleSaved(5);
    assert.deepEqual(store.getSaved(), [5, 3]);
    assert.equal(store.isSaved('5'), true);
  });
});

describe('recently viewed', () => {
  test('newest first, no repeats', () => {
    store.pushRecent(1);
    store.pushRecent(2);
    store.pushRecent(1);
    assert.deepEqual(store.getRecent(), [1, 2]);
  });

  test('only the last 8 are kept', () => {
    for (let id = 1; id <= 10; id += 1) store.pushRecent(id);
    assert.deepEqual(store.getRecent(), [10, 9, 8, 7, 6, 5, 4, 3]);
  });
});

describe('applications', () => {
  test('a new application starts at "applied", with one history entry', () => {
    const record = store.addApplication({ jobId: 3, userId: 'u-jane', name: 'Jane' });

    assert.equal(record.stage, 'applied');
    assert.equal(record.history.length, 1);
    assert.equal(typeof record.id, 'string');
    assert.deepEqual(store.getApplications(), [record]);
  });

  test('can be looked up by user and by job', () => {
    store.addApplication({ jobId: 3, userId: 'u-jane' });
    store.addApplication({ jobId: 4, userId: 'u-sam' });

    assert.equal(store.applicationsFor('u-jane').length, 1);
    assert.equal(store.applicationsForJob('4').length, 1);
    assert.equal(store.hasApplied('3', 'u-jane'), true);
    assert.equal(store.hasApplied(4, 'u-jane'), false);
  });

  test('moving a stage is written down in the history', () => {
    const { id } = store.addApplication({ jobId: 3, userId: 'u-jane' });
    store.setApplicationStage(id, 'interview');

    const [saved] = store.getApplications();
    assert.equal(saved.stage, 'interview');
    assert.deepEqual(saved.history.map((h) => h.stage), ['applied', 'interview']);
  });

  test('moving an application that does not exist changes nothing', () => {
    store.addApplication({ jobId: 3, userId: 'u-jane' });
    const before = store.getApplications();

    store.setApplicationStage('no-such-id', 'offer');
    assert.deepEqual(store.getApplications(), before);
  });

  test('withdrawing removes it', () => {
    const { id } = store.addApplication({ jobId: 3, userId: 'u-jane' });
    store.withdrawApplication(id);
    assert.deepEqual(store.getApplications(), []);
  });
});

describe('job alerts', () => {
  test('add, pause, resume and remove', () => {
    store.addAlert({ discipline: 'Design', location: 'London' });
    const [alert] = store.getAlerts();
    assert.equal(alert.active, true);

    store.toggleAlert(alert.id);
    assert.equal(store.getAlerts()[0].active, false);

    store.toggleAlert(alert.id);
    assert.equal(store.getAlerts()[0].active, true);

    store.removeAlert(alert.id);
    assert.deepEqual(store.getAlerts(), []);
  });
});

describe('companies created at sign-up', () => {
  test('the same company is not added twice', () => {
    store.addCustomCompany({ id: 'acme', name: 'Acme' });
    store.addCustomCompany({ id: 'acme', name: 'Acme again' });
    assert.deepEqual(store.getCustomCompanies(), [{ id: 'acme', name: 'Acme' }]);
  });
});

describe('profiles', () => {
  test('an unknown user gets an empty profile', () => {
    const profile = store.getProfile('nobody');
    assert.equal(profile.headline, '');
    assert.deepEqual(profile.skills, []);
    assert.equal(profile.level, 'Mid');
  });

  test('setProfile keeps the fields it was not given', () => {
    store.setProfile('u-jane', { headline: 'Designer' });
    store.setProfile('u-jane', { location: 'Berlin' });

    const profile = store.getProfile('u-jane');
    assert.equal(profile.headline, 'Designer');
    assert.equal(profile.location, 'Berlin');
  });

  test('profiles of different users stay apart', () => {
    store.setProfile('a', { headline: 'A' });
    store.setProfile('b', { headline: 'B' });
    assert.equal(store.getProfile('a').headline, 'A');
  });

  test('completeness: empty is 0%, everything filled in is 100%', () => {
    assert.equal(store.profileCompleteness(store.getProfile('nobody')), 0);

    const full = {
      headline: 'Frontend engineer',
      about: 'A paragraph that is comfortably longer than forty characters.',
      location: 'London',
      skills: ['React', 'CSS', 'HTML'],
      experience: [{ role: 'Engineer' }],
      education: [{ what: 'BSc' }],
      links: { website: '', github: 'https://github.com/me', linkedin: '' },
      openTo: ['Remote']
    };
    assert.equal(store.profileCompleteness(full), 100);
  });

  test('completeness: each check counts by its weight', () => {
    const profile = { ...store.getProfile('nobody'), headline: 'Designer' };
    assert.equal(store.profileCompleteness(profile), Math.round((2 / 13) * 100)); // headline weighs 2 of 13
  });
});

describe('theme', () => {
  test('null until the visitor picks one', () => {
    assert.equal(store.getTheme(), null);
    store.setTheme('dark');
    assert.equal(store.getTheme(), 'dark');
  });

  test('ignores a stored value that is not light or dark', () => {
    localStorage.setItem('nexjob:v2:theme', JSON.stringify('purple'));
    assert.equal(store.getTheme(), null);
  });
});

describe('pipeline stages', () => {
  test('stageIndex and stageLabel', () => {
    assert.equal(store.stageIndex('applied'), 0);
    assert.equal(store.stageIndex('offer'), 3);
    assert.equal(store.stageIndex('nope'), -1);

    assert.equal(store.stageLabel('interview'), 'Interview');
    assert.equal(store.stageLabel('closed'), 'Not moving forward');
    assert.equal(store.stageLabel('nope'), 'Applied');
  });
});

describe('accounts and session', () => {
  test('the two demo accounts are there the first time', () => {
    const emails = store.getAccounts().map((a) => a.email);
    assert.deepEqual(emails, ['jane@example.com', 'alex@example.com']);
  });

  test('session: set, read, clear', () => {
    store.setSession({ id: 'u-jane' });
    assert.deepEqual(store.getSession(), { id: 'u-jane' });

    store.clearSession();
    assert.equal(store.getSession(), null);
  });
});

describe('when storage goes wrong', () => {
  test('broken JSON is ignored and the default is used', () => {
    localStorage.setItem('nexjob:v2:saved', '{this is not json');
    assert.deepEqual(store.getSaved(), []);
  });

  test('if storage is switched off, reading and writing do not crash', () => {
    const working = globalThis.localStorage;
    globalThis.localStorage = {
      getItem() {
        throw new Error('storage is off');
      },
      setItem() {
        throw new Error('storage is off');
      },
      removeItem() {
        throw new Error('storage is off');
      }
    };

    try {
      assert.doesNotThrow(() => store.toggleSaved(1));
      assert.deepEqual(store.getSaved(), []);
      assert.doesNotThrow(() => store.clearSession());
    } finally {
      globalThis.localStorage = working;
    }
  });
});

describe('migrate (data from the first version of the app)', () => {
  test('copies old bookmarks and the old theme, once', () => {
    localStorage.setItem('nexjob:saved', JSON.stringify(['3', '5']));
    localStorage.setItem('nexjob:theme', 'dark');

    store.migrate();
    assert.deepEqual(store.getSaved(), [3, 5]);
    assert.equal(store.getTheme(), 'dark');

    // A second run does nothing, even if the old keys change.
    localStorage.setItem('nexjob:saved', JSON.stringify(['9']));
    store.migrate();
    assert.deepEqual(store.getSaved(), [3, 5]);
  });

  test('does not overwrite roles saved in the new version', () => {
    store.toggleSaved(7);
    localStorage.setItem('nexjob:saved', JSON.stringify(['3']));

    store.migrate();
    assert.deepEqual(store.getSaved(), [7]);
  });
});

describe('newId', () => {
  test('gives a different id each time', () => {
    const made = new Set();
    for (let i = 0; i < 100; i += 1) made.add(store.newId());
    assert.equal(made.size, 100);
  });
});
