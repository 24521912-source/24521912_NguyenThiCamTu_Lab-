const SIGNATURES = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
} as const;

export type ImageType = keyof typeof SIGNATURES;

/**
 * Detects the image type from the first bytes of a file. A match is one guard only: it does not
 * show that the rest of the file is valid or harmless.
 */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  for (const [type, signature] of Object.entries(SIGNATURES)) {
    if (signature.every((byte, index) => bytes[index] === byte)) return type as ImageType;
  }
  return null;
}
