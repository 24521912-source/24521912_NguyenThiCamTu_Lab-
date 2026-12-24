import { z } from 'zod';

import {
  captionSchema,
  dossierSchema,
  imageAltSchema,
  petitionSchema,
  postSchema,
  reelDescriptionSchema,
  reelSchema,
  reelTitleSchema,
  streakSchema,
  verificationSchema,
} from './evidence.ts';
import { idSchema, matchSchema, reactionSchema, standingsSnapshotSchema } from './football.ts';

/** Sent again unchanged on a retry, so one intent creates one record. */
const clientRequestId = z.uuid();
const publicId = z.string().min(1).max(255);

// Strict objects: a client-supplied author, role or URL is rejected, not ignored.

/** POST /api/v2/posts */
export const createPostRequestSchema = z.strictObject({
  clientRequestId,
  caption: captionSchema,
  imageAlt: imageAltSchema,
  dossierId: idSchema.nullable(),
  publicId,
});
export type CreatePostRequest = z.infer<typeof createPostRequestSchema>;

/** POST /api/v2/reels */
export const createReelRequestSchema = z.strictObject({
  clientRequestId,
  title: reelTitleSchema,
  description: reelDescriptionSchema,
  publicId,
});
export type CreateReelRequest = z.infer<typeof createReelRequestSchema>;

/** PATCH /api/v2/posts/:id, moderators only */
export const moderatePostRequestSchema = z.strictObject({ verification: verificationSchema });

/** POST /api/v2/reactions */
export const createReactionRequestSchema = z.strictObject({
  clientRequestId,
  matchId: idSchema,
  text: reactionSchema.shape.text,
});
export type CreateReactionRequest = z.infer<typeof createReactionRequestSchema>;

/** GET /api/v2/me */
export const meSchema = z.object({ uid: idSchema, role: z.enum(['member', 'moderator']) });
export type Me = z.infer<typeof meSchema>;

/** GET /api/v2/snapshot: everything a page needs before live deltas arrive. */
export const snapshotSchema = z.object({
  posts: z.array(postSchema),
  reels: z.array(reelSchema),
  dossiers: z.array(dossierSchema),
  petition: petitionSchema.nullable(),
  matches: z.array(matchSchema),
  standings: z.array(standingsSnapshotSchema),
  reactions: z.array(reactionSchema),
  streaks: z.array(streakSchema),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

/** GET /api/v2/dossiers/:id */
export const dossierDetailSchema = z.object({ dossier: dossierSchema, posts: z.array(postSchema) });
export type DossierDetail = z.infer<typeof dossierDetailSchema>;

/** POST /api/v2/petition/sign. One signature per account; signing again changes nothing. */
export const signPetitionResponseSchema = z.object({ petition: petitionSchema, alreadySigned: z.boolean() });
export type SignPetitionResponse = z.infer<typeof signPetitionResponseSchema>;
