/**
 * The files in src/lib were written for the browser. Node does not have
 * window, localStorage or sessionStorage, so this file makes simple ones.
 *
 * Every test file imports this first:  import '../setup.js';
 */

// localStorage and sessionStorage: a plain object that keeps text by key.
class MemoryStorage {
  constructor() {
    this.items = {};
  }

  getItem(key) {
    if (key in this.items) return this.items[key];
    return null;
  }

  setItem(key, value) {
    this.items[key] = String(value);
  }

  removeItem(key) {
    delete this.items[key];
  }

  clear() {
    this.items = {};
  }
}

// defineProperty, because Node already has an (unfinished) localStorage of its own.
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true, writable: true });
Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true, writable: true });

// window: something that can send events (for toast), with an address and a history.
const fakeWindow = new EventTarget();

fakeWindow.location = { hostname: 'localhost', hash: '' };

fakeWindow.history = {
  state: null,
  replaceState(state, title, url) {
    fakeWindow.location.hash = url;
  },
  pushState(state, title, url) {
    fakeWindow.location.hash = url;
  }
};

globalThis.window = fakeWindow;
