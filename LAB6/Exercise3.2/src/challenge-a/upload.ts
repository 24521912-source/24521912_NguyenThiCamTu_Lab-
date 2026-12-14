import express, { type ErrorRequestHandler, type Express } from 'express';
import multer from 'multer';

/** Default upload ceiling (1 MiB). Multer aborts the stream once it is exceeded. */
export const MAX_UPLOAD_BYTES = 1024 * 1024;

export type ImageType = 'image/png' | 'image/jpeg' | 'image/webp';

const ALLOWED_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

export interface StoredImage {
  type: ImageType;
  bytes: Buffer;
  originalName: string;
}

/** Persistence boundary. Only validated images may reach it. */
export interface MediaStore {
  save(image: StoredImage): Promise<string>;
}

/** Detects the real image format from magic bytes; the client-declared MIME type is never trusted. */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  const startsWith = (signature: readonly number[], offset = 0): boolean =>
    bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte);

  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  // WebP: "RIFF" <4-byte size> "WEBP"
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

class UnsupportedMediaTypeError extends Error {}

export function createUploadApp(store: MediaStore, maxBytes = MAX_UPLOAD_BYTES): Express {
  const upload = multer({
    // Bounded memory storage: nothing touches disk before validation.
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 0 },
    // Synchronous metadata check at intake. The file bytes have NOT been read yet,
    // so magic bytes cannot be inspected here; that happens after ingestion below.
    fileFilter: (_req, file, callback) => {
      if (ALLOWED_TYPES.includes(file.mimetype)) {
        callback(null, true);
      } else {
        callback(new UnsupportedMediaTypeError('Unsupported media type.'));
      }
    },
  });

  const app = express();

  app.post('/media', upload.single('image'), async (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'An image file is required.' });
      return;
    }

    const detected = detectImageType(file.buffer);
    if (detected === null || detected !== file.mimetype) {
      res.status(415).json({ error: 'File content does not match an allowed image type.' });
      return;
    }

    const id = await store.save({ type: detected, bytes: file.buffer, originalName: file.originalname });
    res.status(201).json({ id, type: detected, size: file.size });
  });

  const handleUploadError: ErrorRequestHandler = (error, _req, res, next) => {
    if (error instanceof multer.MulterError) {
      res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.code });
      return;
    }
    if (error instanceof UnsupportedMediaTypeError) {
      res.status(415).json({ error: error.message });
      return;
    }
    next(error);
  };
  app.use(handleUploadError);

  return app;
}
