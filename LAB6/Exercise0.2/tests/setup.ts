import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

/*
 * Test-environment shim: jsdom builds `new FormData(form)` from its internal
 * file list, which user-event's `upload()` cannot populate (it only overrides
 * the `files` property). Rebuild file entries from `input.files` the way a real
 * browser does, including the empty File a browser sends for an empty input.
 * Production code keeps using the native constructor unchanged.
 */
class BrowserLikeFormData extends FormData {
  constructor(form?: HTMLFormElement, submitter?: HTMLElement | null) {
    super(form, submitter);
    if (!form) return;

    for (const input of form.querySelectorAll<HTMLInputElement>('input[type="file"][name]')) {
      if (input.disabled) continue;
      this.delete(input.name);
      const files = Array.from(input.files ?? []);
      if (files.length === 0) {
        this.append(input.name, new File([], '', { type: 'application/octet-stream' }));
      }
      for (const file of files) this.append(input.name, file);
    }
  }
}

globalThis.FormData = BrowserLikeFormData;

afterEach(() => {
  cleanup();
});
