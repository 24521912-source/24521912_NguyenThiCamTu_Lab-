import { petitionSchema } from '@s3t/contracts';
import type { SignPetitionResponse } from '@s3t/contracts';
import { Router } from 'express';
import mongoose from 'mongoose';

import { getUser } from '../auth.ts';
import type { Guards } from '../auth.ts';
import { HttpError } from '../errors.ts';
import { isDuplicateOf, PetitionModel, PetitionSignatureModel, toDto } from '../models.ts';

export const PETITION_ID = 'demo-petition';

/** The signature and the increment commit together, so a failure can neither lose nor double a count. */
async function signPetition(uid: string): Promise<SignPetitionResponse> {
  try {
    const petition = await mongoose.connection.transaction(async (session) => {
      await PetitionSignatureModel.create([{ petitionId: PETITION_ID, uid }], { session });
      const updated = await PetitionModel.findByIdAndUpdate(
        PETITION_ID,
        { $inc: { count: 1, version: 1 } },
        { returnDocument: 'after', session },
      ).lean();
      if (!updated) throw new HttpError(404, 'There is no petition to sign');
      return updated;
    });
    return { petition: toDto(petitionSchema, petition as object), alreadySigned: false };
  } catch (error: unknown) {
    if (!isDuplicateOf('uid', error)) throw error;
    return { petition: toDto(petitionSchema, await PetitionModel.findById(PETITION_ID).orFail().lean()), alreadySigned: true };
  }
}

export function createPetitionRouter({ requireUser }: Guards): Router {
  const router = Router();
  router.post('/sign', requireUser, async (_req, res) => void res.json(await signPetition(getUser(res).uid)));
  return router;
}
