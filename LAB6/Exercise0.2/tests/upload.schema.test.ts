import { describe, expect, it } from 'vitest';

import { MAX_CAPTION_LENGTH, MAX_MEDIA_BYTES, validateUpload } from '../src/features/upload/upload.schema';

function form(caption: string | null, media: File | null) {
  const data = new FormData();
  if (caption !== null) data.set('caption', caption);
  if (media) data.set('media', media);
  return data;
}

const png = (bytes = 8) => new File([new Uint8Array(bytes)], 'photo.png', { type: 'image/png' });

describe('validateUpload', () => {
  it('accepts a trimmed caption and an image', () => {
    const result = validateUpload(form('  Hello  ', png()));
    expect(result.success && result.data.caption).toBe('Hello');
  });

  it.each([
    ['missing caption', form(null, png()), 'caption', 'Caption is required.'],
    ['blank caption', form('   ', png()), 'caption', 'Caption is required.'],
    ['long caption', form('x'.repeat(MAX_CAPTION_LENGTH + 1), png()), 'caption', 'at most'],
    ['missing file', form('Hi', null), 'media', 'Choose an image'],
    ['empty file input', form('Hi', new File([], '', { type: 'application/octet-stream' })), 'media', 'Choose an image'],
    ['wrong type', form('Hi', new File(['x'], 'a.txt', { type: 'text/plain' })), 'media', 'PNG, JPEG'],
    ['oversized file', form('Hi', png(MAX_MEDIA_BYTES + 1)), 'media', '5 MB'],
  ] as const)('rejects %s', (_label, data, field, message) => {
    const result = validateUpload(data);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors[field]).toContain(message);
  });
});
