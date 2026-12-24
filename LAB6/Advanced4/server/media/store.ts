import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

const idSchema = z.uuidv4();

const recordSchema = z.object({
  id: idSchema,
  owner: z.string(),
  type: z.enum(['image/jpeg', 'image/png']),
  size: z.number().int().positive(),
  published: z.boolean(),
});

export type MediaRecord = z.output<typeof recordSchema>;

/** Keeps each image as `<id>.bin` with its metadata in `<id>.json`. Only the server chooses the ID. */
export class MediaStore {
  readonly #dir: string;

  constructor(dir: string) {
    this.#dir = path.resolve(dir);
  }

  async save(owner: string, type: MediaRecord['type'], bytes: Buffer): Promise<MediaRecord> {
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

  /** Returns null for unknown media and for anything that is not a UUID, before any path is built. */
  async find(id: string): Promise<MediaRecord | null> {
    if (!idSchema.safeParse(id).success) return null;
    try {
      return recordSchema.parse(JSON.parse(await readFile(this.#file(id, 'json'), 'utf8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  read(record: MediaRecord): Promise<Buffer> {
    return readFile(this.#file(record.id, 'bin'));
  }

  async publish(record: MediaRecord): Promise<MediaRecord> {
    const published = { ...record, published: true };
    const target = this.#file(record.id, 'json');
    const temporary = `${target}.${randomUUID()}.tmp`;
    // A rename replaces the metadata in one step, so a crash cannot leave a half-written file.
    await writeFile(temporary, JSON.stringify(published), { flag: 'wx' });
    await rename(temporary, target);
    return published;
  }

  /** `idSchema` also protects this last step, in case a caller ever passes an unchecked value. */
  #file(id: string, extension: 'bin' | 'json') {
    return path.join(this.#dir, `${idSchema.parse(id)}.${extension}`);
  }
}
