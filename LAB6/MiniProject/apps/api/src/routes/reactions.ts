import { createReactionRequestSchema, reactionSchema } from '@s3t/contracts';
import { Router } from 'express';

import { getUser } from '../auth.ts';
import type { Guards } from '../auth.ts';
import { createOnce } from '../createOnce.ts';
import { HttpError, parseInput } from '../errors.ts';
import { MatchModel, ReactionModel, toDto } from '../models.ts';

export function createReactionsRouter({ requireUser }: Guards): Router {
  const router = Router();

  router.post('/', requireUser, async (req, res) => {
    const { clientRequestId, ...payload } = parseInput(createReactionRequestSchema, req.body);
    const user = getUser(res);

    const { record, created } = await createOnce(ReactionModel, { authorUid: user.uid, clientRequestId }, payload, async () => {
      if (!(await MatchModel.exists({ _id: payload.matchId, status: 'completed' }))) {
        throw new HttpError(400, 'Reactions open when the match is completed');
      }
      return { authorName: user.name };
    });
    res.status(created ? 201 : 200).json(toDto(reactionSchema, record));
  });

  return router;
}
