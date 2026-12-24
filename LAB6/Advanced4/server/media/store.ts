import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ImageType } from './signature.ts';

export interface MediaRecord {
  id: string;
  owner: string;
  type: ImageType;
  size: number;
  published: boolean;
}

/** Keeps each image as `<id>.bin` with its metadata in `<id>.json`. Only the server chooses the ID. */
export class MediaStore {
  readonly #dir: string;

  constructor(dir: string) {
    this.#dir = path.resolve(dir);
  }

  async save(owner: string, type: ImageType, bytes: Buffer): Promise<MediaRecord> {
    const record: MediaRecord = { id: randomUUID(), owner, type, size: bytes.length, published: false };
    await mkdir(this.#dir, { recursive: true });
    try {
      // The metadata is written last, so an image without metadata is never served.
      await writeFile(this.#file(record.id, 'bin'), bytes, { flag: 'wx' });
      await writeFile(this.#file(record.id, 'json'), JSON.stringify(record), { flag: 'wx' });
    } catch (error) {
      await rm(this.#file(record.id, 'bin'), { force: true });
      await rm(this.#file(record.id, 'json'), { force: true });
      throw error;
    }
    return record;
  }

  #file(id: string, extension: 'bin' | 'json') {
    return path.join(this.#dir, `${id}.${extension}`);
  }
}
