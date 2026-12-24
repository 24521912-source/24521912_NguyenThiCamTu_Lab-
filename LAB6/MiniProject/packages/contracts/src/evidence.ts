import { z } from 'zod';

import { idSchema, timestampSchema, versionSchema } from './football.ts';

/** An HTTPS CDN address, or a demo file shipped with the web app. */
const mediaUrlSchema = z.union([z.url({ protocol: /^https$/ }).max(2048), z.string().regex(/^\/media\/[\w-]+\.\w+$/)]);

const text = (max: number, missing: string) =>
  z.string().trim().min(1, missing).max(max, `Use at most ${max} characters.`);

export const captionSchema = text(500, 'Write a caption.');
export const imageAltSchema = text(200, 'Describe the image for people who cannot see it.');
export const reelTitleSchema = text(100, 'Write a title.');
export const reelDescriptionSchema = text(500, 'Describe what the clip shows.');

export const verificationSchema = z.enum(['unverified', 'verified']);

export const postSchema = z.object({
  id: idSchema,
  /** Raised on every change, so clients can order updates. */
  version: versionSchema,
  authorUid: idSchema,
  authorName: text(80, 'An author name is required.'),
  caption: captionSchema,
  imageUrl: mediaUrlSchema,
  imageAlt: imageAltSchema,
  dossierId: idSchema.nullable(),
  /** Only a moderator can change this, through the API. */
  verification: verificationSchema,
  isDemo: z.boolean(),
  createdAt: timestampSchema,
});
export type Post = z.infer<typeof postSchema>;

export const reelSchema = z.object({
  id: idSchema,
  version: versionSchema,
  authorUid: idSchema,
  authorName: text(80, 'An author name is required.'),
  title: reelTitleSchema,
  description: reelDescriptionSchema,
  videoUrl: mediaUrlSchema,
  isDemo: z.boolean(),
  createdAt: timestampSchema,
});
export type Reel = z.infer<typeof reelSchema>;

export const dossierSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,60}$/),
  title: text(120, 'A title is required.'),
  summary: text(1000, 'A summary is required.'),
  stories: z
    .array(z.object({ id: idSchema, happenedAt: z.string().min(1).max(60), title: z.string().min(1).max(120), text: z.string().min(1).max(1000) }))
    .max(50),
  isDemo: z.boolean(),
});
export type Dossier = z.infer<typeof dossierSchema>;

export const petitionSchema = z.object({
  id: idSchema,
  version: versionSchema,
  title: text(120, 'A title is required.'),
  description: text(500, 'A description is required.'),
  goal: z.int().positive(),
  count: z.int().nonnegative(),
  isDemo: z.boolean(),
});
export type Petition = z.infer<typeof petitionSchema>;

/** A losing-streak value recorded by the server each time it changes. */
export const streakSchema = z.object({
  id: idSchema,
  version: versionSchema,
  teamId: idSchema,
  count: z.int().nonnegative(),
  since: timestampSchema.nullable(),
  createdAt: timestampSchema,
});
export type Streak = z.infer<typeof streakSchema>;
