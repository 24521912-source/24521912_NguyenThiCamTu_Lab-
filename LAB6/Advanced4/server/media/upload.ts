import type { RequestHandler } from 'express';
import multer, { MulterError } from 'multer';
import sharp from 'sharp';
import { currentUser } from '../auth.ts';
import { HttpError } from '../errors.ts';
import { detectImageType, type ImageType } from './signature.ts';
import type { MediaStore } from './store.ts';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_PIXELS = 16_000_000;
export const MAX_CONCURRENT_UPLOADS = 4;

/** Files are buffered in memory, so the number of simultaneous uploads must be bounded as well. */
function limitConcurrency(max: number): RequestHandler {
  let active = 0;
  return (_req, res, next) => {
    if (active >= max) {
      res.set('Retry-After', '5');
      throw new HttpError(503, 'Too many uploads are in progress. Try again shortly');
    }
    active += 1;
    // "close" also fires when the client disconnects.
    res.once('close', () => {
      active -= 1;
    });
    next();
  };
}

const parseMultipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0, parts: 1, fieldNameSize: 32, headerPairs: 16 },
}).single('file');

/** With memory storage every parser error is caused by the request, so none of them is a 500. */
const parseFile: RequestHandler = (req, res, next) => {
  parseMultipart(req, res, (error: unknown) => {
    if (!error) next();
    else if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') next(new HttpError(413, 'The file is larger than 2 MiB'));
    else next(new HttpError(400, 'Send a multipart form with exactly one "file" field'));
  });
};

/** Reads every pixel, so a valid signature followed by damaged or non-image data is rejected. */
async function assertDecodable(bytes: Buffer, type: ImageType) {
  let format: string;
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error' });
    ({ format } = await image.metadata());
    await image.stats();
  } catch {
    throw new HttpError(422, 'The image is damaged or has more than 16 million pixels');
  }
  if (`image/${format}` !== type) throw new HttpError(422, 'The image could not be read as its detected type');
}

export function uploadHandlers(store: MediaStore): RequestHandler[] {
  return [
    limitConcurrency(MAX_CONCURRENT_UPLOADS),
    parseFile,
    async (req, res) => {
      const { file } = req;
      if (!file || file.size === 0) throw new HttpError(400, 'Choose a file to upload');

      const type = detectImageType(file.buffer);
      if (!type) throw new HttpError(415, 'Only JPEG and PNG images are accepted');
      // file.mimetype is the client's claim. It is compared with the bytes and never trusted by itself.
      if (file.mimetype !== type) throw new HttpError(415, 'The file content does not match its declared type');
      await assertDecodable(file.buffer, type);

      const { id, size, published } = await store.save(currentUser(res).id, type, file.buffer);
      res.status(201).json({ id, type, size, published });
    },
  ];
}
