import {
  dossierDetailSchema,
  dossierSchema,
  matchSchema,
  petitionSchema,
  postSchema,
  reactionSchema,
  reelSchema,
  snapshotSchema,
  standingsSnapshotSchema,
  streakSchema,
} from '@s3t/contracts';
import type { DossierDetail, Snapshot } from '@s3t/contracts';
import { Router } from 'express';

import { HttpError } from '../errors.ts';
import {
  DossierModel,
  MatchModel,
  PetitionModel,
  PostModel,
  ReactionModel,
  ReelModel,
  StandingsModel,
  StreakModel,
  toDto,
} from '../models.ts';

const FEED_LIMIT = 50;
const newest = { createdAt: -1, _id: -1 } as const;

async function readSnapshot(): Promise<Snapshot> {
  const [posts, reels, dossiers, petition, matches, standings, reactions, streaks] = await Promise.all([
    PostModel.find().sort(newest).limit(FEED_LIMIT).lean(),
    ReelModel.find().sort(newest).limit(FEED_LIMIT).lean(),
    DossierModel.find().sort({ _id: 1 }).lean(),
    PetitionModel.findOne().lean(),
    MatchModel.find().sort({ kickoffAt: -1 }).limit(FEED_LIMIT).lean(),
    StandingsModel.find().sort({ takenAt: -1 }).limit(2).lean(),
    ReactionModel.find().sort(newest).limit(FEED_LIMIT).lean(),
    StreakModel.find().sort(newest).limit(FEED_LIMIT).lean(),
  ]);

  return snapshotSchema.parse({
    posts: posts.map((record) => toDto(postSchema, record)),
    reels: reels.map((record) => toDto(reelSchema, record)),
    dossiers: dossiers.map((record) => toDto(dossierSchema, record)),
    petition: petition && toDto(petitionSchema, petition),
    matches: matches.map((record) => toDto(matchSchema, record)),
    standings: standings.map((record) => toDto(standingsSnapshotSchema, record)),
    reactions: reactions.map((record) => toDto(reactionSchema, record)),
    streaks: streaks.map((record) => toDto(streakSchema, record)),
  });
}

async function readDossier(id: string): Promise<DossierDetail> {
  const dossier = await DossierModel.findById(id).lean();
  if (!dossier) throw new HttpError(404, 'This dossier does not exist');
  const posts = await PostModel.find({ dossierId: id }).sort(newest).limit(FEED_LIMIT).lean();
  return dossierDetailSchema.parse({
    dossier: toDto(dossierSchema, dossier),
    posts: posts.map((record) => toDto(postSchema, record)),
  });
}

/** Public, read-only data. */
export function createSnapshotRouter(): Router {
  const router = Router();
  router.get('/snapshot', async (_req, res) => void res.json(await readSnapshot()));
  router.get('/dossiers/:id', async (req, res) => void res.json(await readDossier(req.params.id)));
  return router;
}
