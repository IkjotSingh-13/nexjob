/**
 * The address bar.
 *
 * The app uses React Router's HashRouter, so the page and its ?query come
 * after the #:  index.html#/job?id=3  is page "/job" with id=3.
 */

// The ?query part of the address, as a URLSearchParams.
export const getParams = () => new URLSearchParams(window.location.hash.split('?')[1] || '');

// One value from the address: getParam('id') on #/job?id=3 gives "3".
export const getParam = (name) => getParams().get(name) || '';

// Build a link, leaving out empty values.
// pageUrl('/jobs', { q: 'React', where: '' }) -> "/jobs?q=React"
export const pageUrl = (page, params = {}) => {
  const search = new URLSearchParams();

  for (const key in params) {
    if (params[key]) search.set(key, params[key]);
  }

  const text = search.toString();
  if (text === '') return page;
  return `${page}?${text}`;
};

// Change the address without opening a new page (the router state is passed along).
export const replaceAddress = (path) => {
  window.history.replaceState(window.history.state, '', `#${path}`);
};

export const pushAddress = (path) => {
  window.history.pushState(window.history.state, '', `#${path}`);
};
