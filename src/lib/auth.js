/**
 * Accounts and sign-in.
 *
 * Demo only: passwords sit in localStorage in plain text, because the REST API
 * only stores jobs and companies. Never reuse a real password here.
 *
 * signIn and register both return a Promise. After either one, the page calls
 * setUser(user) so every component sees who is signed in.
 */

import {
  getAccounts,
  saveAccounts,
  setSession,
  clearSession,
  addCustomCompany,
  newId
} from './store.js';
import { initials, colourFor } from './format.js';
import { fakeServer } from './promise.js';

const AVATAR_COLOURS = ['#2B36C4', '#17694A', '#8A5A00', '#7A2E6B', '#1F5C7A'];

// Keep the signed-in user, without the password.
const startSession = (account) => {
  const user = {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    companyId: account.companyId || null,
    avatarBg: account.avatarBg,
    initials: initials(account.name),
    signedInAt: new Date().toISOString()
  };

  setSession(user);
  return user;
};

// The account that uses this email address (any capitals), or undefined.
const findAccount = (accounts, email) => {
  const wanted = email.trim().toLowerCase();
  return accounts.find((account) => account.email.toLowerCase() === wanted);
};

// "Acme Labs!" -> "acme-labs"
const makeCompanyId = (name) => {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (id === '') return newId();
  return id;
};

/** @returns {Promise<Object>} the signed-in user, or an error */
export const signIn = (email, password) => {
  return fakeServer(() => {
    const account = findAccount(getAccounts(), email);

    if (!account) throw new Error('No account uses that email address.');
    if (account.password !== password) throw new Error('That password does not match.');

    return startSession(account);
  });
};

/** @param {{name, email, password, role, companyId?, companyName?}} details */
export const register = (details) => {
  return fakeServer(() => {
    const accounts = getAccounts();
    const email = details.email.trim().toLowerCase();

    if (findAccount(accounts, email)) {
      throw new Error('That email already has an account. Sign in instead.');
    }

    let companyId = details.companyId || null;

    // An employer at a company we do not list gets a company made for them.
    if (details.role === 'employer' && !companyId && details.companyName) {
      const name = details.companyName.trim();
      companyId = makeCompanyId(name);

      addCustomCompany({
        id: companyId,
        name,
        initial: name.charAt(0).toUpperCase(),
        brandBg: colourFor(name),
        brandFg: '#FFFFFF',
        industry: 'Not stated',
        size: 'Not stated',
        hq: 'Not stated',
        founded: new Date().getFullYear(),
        site: '',
        tagline: '',
        about: `${name} has not written a company profile yet.`,
        perks: []
      });
    }

    const account = {
      id: newId(),
      name: details.name.trim(),
      email,
      password: details.password,
      role: details.role === 'employer' ? 'employer' : 'seeker',
      companyId,
      // Each new account takes the next colour, going round after the last one.
      avatarBg: AVATAR_COLOURS[accounts.length % AVATAR_COLOURS.length]
    };

    saveAccounts([...accounts, account]);
    return startSession(account);
  });
};

export const signOut = () => clearSession();
