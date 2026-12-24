import { describe, expect, it } from 'vitest';
import { detectImageType } from '../server/media/signature.ts';

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (text: string) => [...Buffer.from(text, 'latin1')];

describe('detectImageType', () => {
  it.each([
    ['JPEG (JFIF)', [...JPEG, 0xe0, 0x00], 'image/jpeg'],
    ['JPEG (Exif)', [...JPEG, 0xe1, 0x00], 'image/jpeg'],
    ['PNG', [...PNG, 0x00, 0x00], 'image/png'],
  ])('detects %s', (_name, bytes, type) => {
    expect(detectImageType(Uint8Array.from(bytes))).toBe(type);
  });

  it.each([
    ['empty input', []],
    ['truncated JPEG signature', JPEG.slice(0, 2)],
    ['four-byte PNG prefix', PNG.slice(0, 4)],
    ['PNG signature without its last byte', PNG.slice(0, 7)],
    ['PNG damaged by newline conversion', [0x89, 0x50, 0x4e, 0x47, 0x0a, 0x1a, 0x0a, 0x00]],
    ['signature that is not at the start', [0x00, ...PNG]],
    ['renamed text', ascii('This is a text file named photo.png')],
    ['GIF', ascii('GIF89a')],
    ['WebP', ascii('RIFF\x00\x00\x00\x00WEBP')],
    ['SVG', ascii('<svg xmlns="http://www.w3.org/2000/svg"/>')],
  ])('rejects %s', (_name, bytes) => {
    expect(detectImageType(Uint8Array.from(bytes))).toBeNull();
  });
});
