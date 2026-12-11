import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
} from 'vitest';

beforeEach(() => {
  Object.defineProperty(
    HTMLDialogElement.prototype,
    'showModal',
    {
      configurable: true,
      writable: true,
      value: function (
        this: HTMLDialogElement,
      ): void {
        this.setAttribute('open', '');
      },
    },
  );

  Object.defineProperty(
    HTMLDialogElement.prototype,
    'close',
    {
      configurable: true,
      writable: true,
      value: function (
        this: HTMLDialogElement,
      ): void {
        this.removeAttribute('open');
      },
    },
  );
});

afterEach(() => {
  cleanup();
});