/**
 * Short status messages ("Role saved").
 *
 * Any file can call toast(). It sends a browser event, and the <Toasts />
 * component listens for it and draws the message.
 */

// tone is 'info', 'ok' or 'stop'
export const toast = (message, tone = 'info') => {
  window.dispatchEvent(new CustomEvent('nexjob:toast', { detail: { message, tone } }));
};
