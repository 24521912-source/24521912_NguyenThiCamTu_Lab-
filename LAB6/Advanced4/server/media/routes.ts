import { Router } from 'express';
import { currentUser, requireRole } from '../auth.ts';
import { HttpError } from '../errors.ts';
import type { MediaRecord, MediaStore } from './store.ts';
import { uploadHandlers } from './upload.ts';

const publicView = ({ id, type, size, published }: MediaRecord) => ({ id, type, size, published });

export function mediaRoutes(store: MediaStore): Router {
  const router = Router();

  /** Unknown, invalid and forbidden IDs give the same answer, so nobody learns that private media exists. */
  async function findFor(id: string, isAllowed: (record: MediaRecord) => boolean): Promise<MediaRecord> {
    const record = await store.find(id);
    if (!record || !isAllowed(record)) throw new HttpError(404, 'Media not found');
    return record;
  }

  router.post('/', requireRole('editor'), ...uploadHandlers(store));

  router.get('/:id', async (req, res) => {
    const user = currentUser(res);
    const record = await findFor(req.params.id, ({ owner, published }) => published || owner === user.id);
    res.set('Content-Type', record.type);
    res.set('Cache-Control', 'private, no-store');
    res.send(await store.read(record));
  });

  router.post('/:id/publish', requireRole('editor'), async (req, res) => {
    const user = currentUser(res);
    const record = await findFor(String(req.params.id), ({ owner }) => owner === user.id);
    res.json(publicView(await store.publish(record)));
  });

  return router;
}
