/**
 * A fake server.
 *
 * There is no real server for accounts and applications, so we return a
 * Promise that answers after 500 ms, just like a real fetch would.
 * Whatever `work` returns becomes the answer; whatever it throws becomes
 * the error.
 */
export const fakeServer = (work) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(work());
      } catch (error) {
        reject(error);
      }
    }, 500);
  });
};
