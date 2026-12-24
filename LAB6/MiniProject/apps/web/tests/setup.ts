import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// jsdom has no modal dialogs. These stubs only switch the open state; focus is tested in a real browser.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
window.scrollTo = () => {};
window.matchMedia = (query) => ({ matches: false, media: query }) as MediaQueryList;
// Not implemented by jsdom. Playback and visibility are tested in a real browser.
window.IntersectionObserver = class {
  observe() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver;
URL.createObjectURL = () => 'blob:preview';
URL.revokeObjectURL = () => {};
