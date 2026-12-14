import type { AllowedMimeType } from '../schemas/media.js';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Zero-length IEND chunk including its fixed CRC: every complete PNG ends with these 12 bytes.
const PNG_IEND = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
const WEBP_CHUNKS = new Set(['VP8 ', 'VP8L', 'VP8X']);

function isPng(bytes: Buffer): boolean {
  return (
    bytes.length >= PNG_SIGNATURE.length + 25 + PNG_IEND.length &&
    bytes.subarray(0, 8).equals(PNG_SIGNATURE) &&
    // The first chunk must be a 13-byte IHDR.
    bytes.readUInt32BE(8) === 13 &&
    bytes.toString('latin1', 12, 16) === 'IHDR' &&
    bytes.subarray(-PNG_IEND.length).equals(PNG_IEND)
  );
}

function isJpeg(bytes: Buffer): boolean {
  // SOI marker followed by another marker, and the EOI marker at the very end.
  return (
    bytes.length >= 4 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff &&
    bytes[bytes.length - 1] === 0xd9
  );
}

function isWebp(bytes: Buffer): boolean {
  return (
    bytes.length >= 20 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP' &&
    WEBP_CHUNKS.has(bytes.toString('latin1', 12, 16)) &&
    // The RIFF header states the remaining length; a mismatch means truncated or padded data.
    bytes.readUInt32LE(4) + 8 === bytes.length
  );
}

/**
 * Identifies JPEG, PNG or WebP from the actual bytes, including a basic completeness check.
 * This is a format check only: it does not decode pixels and is not a malware scanner.
 */
export function detectImageType(bytes: Buffer): AllowedMimeType | null {
  if (isJpeg(bytes)) return 'image/jpeg';
  if (isPng(bytes)) return 'image/png';
  if (isWebp(bytes)) return 'image/webp';
  return null;
}
