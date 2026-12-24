import { Router } from 'express';
import type { Request } from 'express';
import { z } from 'zod';

import { getUser } from '../auth/authenticate.ts';
import { authorize } from '../auth/authorize.ts';
import { permissionsOf } from '../auth/permissions.ts';
import { createContent, editContent, readContent } from '../content/contentService.ts';
import { ContentKindSchema, PAYLOADS } from '../content/schemas.ts';
import { HttpError, parseInput } from '../http/errors.ts';

export const ContentIdSchema = z.string().regex(/^[0-9a-f]{24}$/, 'Invalid content ID.');
const requestId = { clientRequestId: z.uuid().toLowerCase() };

const kindOf = (req: Request) => parseInput(ContentKindSchema, req.params.kind);
const idOf = (req: Request) => parseInput(ContentIdSchema, req.params.id);

export function createContentRouter(): Router {
  const router = Router();

  router.post('/:kind', authorize('content:write'), async (req, res) => {
    const kind = kindOf(req);
    const { clientRequestId, ...payload } = parseInput(PAYLOADS[kind].extend(requestId), req.body);
    const { item, created } = await createContent(kind, getUser(res).id, clientRequestId, payload);
    res.status(created ? 201 : 200).json(item);
  });

  router.get('/:kind/:id', authorize('feed:read'), async (req, res) => {
    const mayModerate = permissionsOf(getUser(res).roles).includes('content:moderate');
    res.json(await readContent(kindOf(req), idOf(req), mayModerate));
  });

  router.patch('/:kind/:id', authorize('content:write'), async (req, res) => {
    const kind = kindOf(req);
    const changes = parseInput(PAYLOADS[kind].partial(), req.body);
    if (Object.keys(changes).length === 0) throw new HttpError(400, 'invalid_request', 'Nothing to change.');
    res.json(await editContent(kind, idOf(req), getUser(res).id, changes));
  });

  return router;
}
