/**
 * Unit tests for the three small helpers: promise.js, url.js and toast.js.
 * Run with: npm run test:unit
 */

import '../setup.js';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeServer } from '../../src/lib/promise.js';
import { getParams, getParam, pageUrl, replaceAddress, pushAddress } from '../../src/lib/url.js';
import { toast } from '../../src/lib/toast.js';

describe('fakeServer (promise.js)', () => {
  test('resolves with what the work returns', async () => {
    const answer = await fakeServer(() => 42);
    assert.equal(answer, 42);
  });

  test('rejects with what the work throws', async () => {
    const failing = fakeServer(() => {
      throw new Error('Nope');
    });
    await assert.rejects(failing, { message: 'Nope' });
  });

  test('answers after about half a second, like a real server', async () => {
    const start = Date.now();
    await fakeServer(() => 'done');
    assert.ok(Date.now() - start >= 450);
  });

  test('works with .then, .catch and .finally too', async () => {
    const steps = [];

    await fakeServer(() => {
      throw new Error('Nope');
    })
      .then(() => steps.push('then'))
      .catch((error) => steps.push(`catch: ${error.message}`))
      .finally(() => steps.push('finally'));

    assert.deepEqual(steps, ['catch: Nope', 'finally']);
  });
});

describe('the address bar (url.js)', () => {
  test('pageUrl leaves out empty values', () => {
    assert.equal(pageUrl('/jobs', { q: 'React', where: '' }), '/jobs?q=React');
    assert.equal(pageUrl('/jobs', {}), '/jobs');
    assert.equal(pageUrl('/jobs'), '/jobs');
  });

  test('pageUrl encodes spaces and symbols', () => {
    assert.equal(pageUrl('/jobs', { q: 'C++ & Go' }), '/jobs?q=C%2B%2B+%26+Go');
  });

  test('getParam reads one value after the #', () => {
    window.location.hash = '#/job?id=3&tab=apply';
    assert.equal(getParam('id'), '3');
    assert.equal(getParam('tab'), 'apply');
    assert.equal(getParam('missing'), '');
    assert.equal(getParams().toString(), 'id=3&tab=apply');
  });

  test('getParam is empty when the address has no ?', () => {
    window.location.hash = '#/jobs';
    assert.equal(getParam('id'), '');
  });

  test('replaceAddress and pushAddress change the address', () => {
    replaceAddress('/jobs?page=2');
    assert.equal(window.location.hash, '#/jobs?page=2');

    pushAddress('/job?id=5');
    assert.equal(getParam('id'), '5');
  });
});

describe('toast (toast.js)', () => {
  test('sends the message and tone as a browser event', () => {
    const received = [];
    const listener = (event) => received.push(event.detail);
    window.addEventListener('nexjob:toast', listener);

    toast('Role saved', 'ok');
    toast('Just so you know'); // no tone given

    window.removeEventListener('nexjob:toast', listener);
    assert.deepEqual(received, [
      { message: 'Role saved', tone: 'ok' },
      { message: 'Just so you know', tone: 'info' }
    ]);
  });
});
