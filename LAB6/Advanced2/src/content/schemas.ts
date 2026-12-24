import { z } from 'zod';

/** Keeps every feed event below the 10 KB limit of a Pusher message. */
const text = z.string().trim().min(1).max(1000);

/** The editable fields of each kind of content. The keys also name the kinds in the API. */
export const PAYLOADS = {
  posts: z.strictObject({ text }),
  reels: z.strictObject({ caption: text, videoUrl: z.url({ protocol: /^https$/ }).max(500) }),
  streaks: z.strictObject({
    team: z.string().trim().min(1).max(80),
    losses: z.number().int().min(0).max(1000),
    note: text,
  }),
};

export type ContentKind = keyof typeof PAYLOADS;
export type PostPayload = z.infer<typeof PAYLOADS.posts>;
export type ReelPayload = z.infer<typeof PAYLOADS.reels>;
export type StreakPayload = z.infer<typeof PAYLOADS.streaks>;

export const ContentKindSchema = z.enum(Object.keys(PAYLOADS) as [ContentKind, ...ContentKind[]]);
