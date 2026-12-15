/**
 * Unit tests for src/lib/auth.js: signing in, creating accounts, signing out.
 * signIn and register return Promises, so these tests use async/await.
 * Run with: npm run test:unit
 */

import '../setup.js';
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { signIn, register, signOut } from '../../src/lib/auth.js';
import { getSession, getAccounts, getCustomCompanies } from '../../src/lib/store.js';

beforeEach(() => localStorage.clear());

describe('signIn', () => {
  test('signs in a demo account and remembers the session', async () => {
    const user = await signIn('jane@example.com', 'password123');

    assert.equal(user.name, 'Jane Okafor');
    assert.equal(user.role, 'seeker');
    assert.equal(user.initials, 'JO');
    assert.equal(getSession().id, user.id);
  });

  test('the email address can have capitals and spaces', async () => {
    const user = await signIn('  JANE@Example.com ', 'password123');
    assert.equal(user.email, 'jane@example.com');
  });

  test('a wrong password is refused', async () => {
    await assert.rejects(signIn('jane@example.com', 'wrong'), { message: 'That password does not match.' });
    assert.equal(getSession(), null);
  });

  test('an unknown email is refused', async () => {
    await assert.rejects(signIn('nobody@example.com', 'password123'), {
      message: 'No account uses that email address.'
    });
  });

  test('the password is never kept in the session', async () => {
    const user = await signIn('alex@example.com', 'password123');
    assert.equal('password' in user, false);
    assert.equal(JSON.stringify(getSession()).includes('password123'), false);
  });
});

describe('register', () => {
  test('creates a job seeker account and signs it in', async () => {
    const user = await register({ name: ' Kim Park ', email: 'KIM@example.com', password: 'secret1', role: 'seeker' });

    assert.equal(user.name, 'Kim Park');
    assert.equal(user.email, 'kim@example.com');
    assert.equal(getSession().id, user.id);
    assert.equal(getAccounts().length, 3); // the two demo accounts + Kim
  });

  test('refuses an email that already has an account', async () => {
    await assert.rejects(
      register({ name: 'Jane', email: 'Jane@example.com', password: 'secret1', role: 'seeker' }),
      { message: 'That email already has an account. Sign in instead.' }
    );
  });

  test('anything but "employer" becomes a job seeker', async () => {
    const user = await register({ name: 'Sam', email: 'sam@example.com', password: 'secret1', role: 'admin' });
    assert.equal(user.role, 'seeker');
  });

  test('an employer can join a company from the list', async () => {
    const user = await register({
      name: 'Ria',
      email: 'ria@example.com',
      password: 'secret1',
      role: 'employer',
      companyId: 'stripe'
    });

    assert.equal(user.role, 'employer');
    assert.equal(user.companyId, 'stripe');
    assert.deepEqual(getCustomCompanies(), []);
  });

  test('an employer at a new company gets a company made for them', async () => {
    const user = await register({
      name: 'Kabir',
      email: 'kabir@example.com',
      password: 'secret1',
      role: 'employer',
      companyName: '  Acme Labs! '
    });

    assert.equal(user.companyId, 'acme-labs');

    const [company] = getCustomCompanies();
    assert.equal(company.id, 'acme-labs');
    assert.equal(company.name, 'Acme Labs!');
    assert.equal(company.initial, 'A');
  });

  test('a company name with no letters or digits still gets an id', async () => {
    const user = await register({
      name: 'Zed',
      email: 'zed@example.com',
      password: 'secret1',
      role: 'employer',
      companyName: '!!!'
    });
    assert.ok(user.companyId.length > 0);
  });
});

describe('signOut', () => {
  test('forgets the session', async () => {
    await signIn('jane@example.com', 'password123');
    signOut();
    assert.equal(getSession(), null);
  });
});
